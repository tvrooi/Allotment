import {
  isValidElement,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';

type EffectEntry = {
  deps: readonly unknown[] | undefined;
  cleanup?: (() => void) | void;
};

type CallbackEntry = {
  deps: readonly unknown[] | undefined;
  fn: unknown;
};

type PendingEffect = {
  index: number;
  fn: () => void | (() => void);
  deps?: readonly unknown[];
};

const state = {
  active: false,
  rendering: false,
  renderChanged: false,
  postEffectDirty: false,
  cursor: 0,
  slots: [] as unknown[],
  callbacks: new Map<number, CallbackEntry>(),
  effects: new Map<number, EffectEntry>(),
  pendingEffects: [] as PendingEffect[],
  report: null as ((field: string, valid: boolean) => void) | null,
};

function depsDiffer(
  prev: readonly unknown[] | undefined,
  next: readonly unknown[] | undefined,
): boolean {
  if (!prev || !next || prev.length !== next.length) return true;
  return next.some((v, i) => !Object.is(v, prev[i]));
}

/**
 * Wraps React's hook exports so `mountComponent` runs real component functions with state,
 * effects, refs and context, while `renderToStaticMarkup` calls pass straight through to React.
 */
export function patchReactHooks(actual: typeof import('react')): typeof import('react') {
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!state.active) return actual.useState(initial);
      const index = state.cursor++;
      if (!(index in state.slots)) {
        state.slots[index] = typeof initial === 'function' ? (initial as () => T)() : initial;
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = state.slots[index] as T;
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        if (!Object.is(prev, resolved)) {
          state.slots[index] = resolved;
          if (state.rendering) state.renderChanged = true;
          else state.postEffectDirty = true;
        }
      };
      return [state.slots[index] as T, setState] as const;
    },
    useRef<T>(initial: T) {
      if (!state.active) return actual.useRef(initial);
      const index = state.cursor++;
      if (!(index in state.slots)) state.slots[index] = { current: initial };
      return state.slots[index] as { current: T };
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T, deps: readonly unknown[]) {
      if (!state.active) return actual.useCallback(fn, deps);
      const index = state.cursor++;
      const prev = state.callbacks.get(index);
      if (!prev || depsDiffer(prev.deps, deps)) {
        state.callbacks.set(index, { deps, fn });
        return fn;
      }
      return prev.fn as T;
    },
    useEffect(fn: () => void | (() => void), deps?: readonly unknown[]) {
      if (!state.active) return actual.useEffect(fn, deps);
      const index = state.cursor++;
      state.pendingEffects.push({ index, fn, deps });
    },
    useId() {
      if (!state.active) return actual.useId();
      const index = state.cursor++;
      if (!(index in state.slots)) state.slots[index] = `:h${index}:`;
      return state.slots[index] as string;
    },
    useContext<T>(ctx: Parameters<typeof actual.useContext<T>>[0]) {
      if (!state.active) return actual.useContext(ctx);
      return state.report as T;
    },
    useSyncExternalStore<T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
      getServerSnapshot?: () => T,
    ) {
      if (!state.active) {
        return actual.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
      }
      return getSnapshot();
    },
    useDebugValue(value: unknown, format?: (v: unknown) => unknown) {
      if (!state.active) return actual.useDebugValue(value, format);
    },
  } as typeof import('react');
}

/** Resets shared hook state between tests */
export function resetHookHarness(): void {
  state.active = false;
  state.rendering = false;
  state.renderChanged = false;
  state.postEffectDirty = false;
  state.cursor = 0;
  state.slots = [];
  state.callbacks.clear();
  state.effects.clear();
  state.pendingEffects = [];
  state.report = null;
}

/** Finds the first React element matching `predicate` in a rendered tree */
export function findElement<P>(
  node: ReactNode,
  predicate: (el: ReactElement<Record<string, unknown>>) => boolean,
): ReactElement<P> {
  if (Array.isArray(node)) {
    for (const child of node) {
      try {
        return findElement<P>(child, predicate);
      } catch {
        // continue searching siblings
      }
    }
  }
  if (isValidElement(node)) {
    const el = node as ReactElement<Record<string, unknown>>;
    if (predicate(el)) return el as ReactElement<P>;
    if (el.props.children !== undefined) {
      return findElement<P>(el.props.children as ReactNode, predicate);
    }
  }
  throw new Error('Matching React element not found');
}

export type RefCallback = (node: HTMLInputElement | null) => void | (() => void);

export interface MountedComponent<P> {
  readonly tree: ReactNode;
  readonly allValid: boolean;
  /** Runs an interaction callback and flushes local state + effects (child-first before deferred parent updates) */
  act(fn: () => void): void;
  /** Updates props (and optional forwarded ref) and renders + flushes effects */
  rerender(nextProps: Partial<P>, nextRef?: ForwardedRef<HTMLInputElement>): void;
  /** Detaches refs (running React 19 cleanup or null callback) and runs effect cleanups */
  unmount(): void;
}

/**
 * Mounts a function or forwardRef component in Vitest with real hook slots, effect cleanups,
 * AmountValidityContext collection and optional React 19 DOM ref attachment.
 */
export function mountComponent<P>(
  renderFn: (props: P, ref: ForwardedRef<HTMLInputElement>) => ReactNode,
  initialProps: P,
  options?: {
    ref?: ForwardedRef<HTMLInputElement>;
    domNode?: HTMLInputElement;
    getRefFromTree?: (tree: ReactNode) => RefCallback | undefined;
    syncDomValue?: (tree: ReactNode, domNode: HTMLInputElement) => void;
  },
): MountedComponent<P> {
  resetHookHarness();
  const invalidFields = new Set<string>();
  state.report = (field, valid) => {
    if (valid) invalidFields.delete(field);
    else invalidFields.add(field);
  };

  let props = initialProps;
  let ref: ForwardedRef<HTMLInputElement> = options?.ref ?? null;
  let tree: ReactNode = null;
  let attachedRefFn: RefCallback | undefined;
  let refCleanup: (() => void) | undefined;

  const detachRef = () => {
    if (refCleanup) {
      const fn = refCleanup;
      refCleanup = undefined;
      fn();
    } else if (attachedRefFn) {
      attachedRefFn(null);
    }
    attachedRefFn = undefined;
  };

  const syncRef = (nextRefFn: RefCallback | undefined) => {
    if (!options?.domNode || nextRefFn === attachedRefFn) return;
    detachRef();
    attachedRefFn = nextRefFn;
    if (attachedRefFn) {
      const ret = attachedRefFn(options.domNode);
      if (typeof ret === 'function') refCleanup = ret;
    }
  };

  const MAX_RENDER_PASSES = 10;
  const MAX_EFFECT_PASSES = 5;

  const renderOnce = () => {
    state.active = true;
    try {
      let converged = false;
      for (let pass = 0; pass < MAX_RENDER_PASSES; pass++) {
        state.cursor = 0;
        state.renderChanged = false;
        state.pendingEffects = [];
        state.rendering = true;
        tree = renderFn(props, ref);
        state.rendering = false;
        if (!state.renderChanged) {
          converged = true;
          break;
        }
      }
      if (!converged) {
        throw new Error(
          `Too many re-renders: component exceeded ${MAX_RENDER_PASSES} render passes`,
        );
      }
      if (options?.domNode) {
        options.syncDomValue?.(tree, options.domNode);
        syncRef(options.getRefFromTree?.(tree));
      }
      const queued = state.pendingEffects;
      state.pendingEffects = [];
      state.postEffectDirty = false;
      for (const eff of queued) {
        const prev = state.effects.get(eff.index);
        if (!prev || depsDiffer(prev.deps, eff.deps)) {
          prev?.cleanup?.();
          state.effects.set(eff.index, { deps: eff.deps, cleanup: eff.fn() });
        }
      }
    } finally {
      state.rendering = false;
      state.active = false;
    }
  };

  const flush = () => {
    renderOnce();
    let effectPasses = 0;
    while (state.postEffectDirty) {
      if (++effectPasses > MAX_EFFECT_PASSES) {
        throw new Error(
          `Too many effect flushes: component exceeded ${MAX_EFFECT_PASSES} effect passes`,
        );
      }
      renderOnce();
    }
  };

  flush();

  return {
    get tree() {
      return tree;
    },
    get allValid() {
      return invalidFields.size === 0;
    },
    act(fn) {
      fn();
      flush();
    },
    rerender(nextProps, nextRef = ref) {
      props = { ...props, ...nextProps };
      ref = nextRef;
      flush();
    },
    unmount() {
      detachRef();
      for (const entry of state.effects.values()) entry.cleanup?.();
      state.effects.clear();
    },
  };
}
