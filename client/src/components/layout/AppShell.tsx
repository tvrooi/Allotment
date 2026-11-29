import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2, Menu, Search } from 'lucide-react';
import { useAccounts } from '../../hooks/useAccounts';
import { useIsPhone } from '../../hooks/useIsPhone';
import { usePreferencesStore } from '../../store/preferencesStore';
import { useUndoKeyboard } from '../../hooks/useUndoKeyboard';
import { useSafeModeKeyboard } from '../../hooks/useSafeModeKeyboard';
import { Toasts } from '../ui/Toasts';
import { ConnectionBanner } from '../connection/ConnectionBanner';
import { DemoBanner } from '../demo/DemoBanner';
import { Sidebar, SidebarDrawer, SafeModeButton } from './Sidebar';
import { BrandName } from '../ui/BrandName';
import logoUrl from '/logo.png';
import { useUpFreshness } from '../../hooks/useUp';
import { useGuideKeyboard } from '../../hooks/useGuideKeyboard';
import { useGuideStore } from '../../store/guideStore';
import { GuideBanner } from '../guide/GuideBanner';
import { GuideTour } from '../guide/GuideTour';
import { GuidesDialog } from '../guide/GuidesDialog';
import { PullToRefresh } from './PullToRefresh';
import { PhoneTabBar } from './PhoneTabBar';
import { AddTransactionModal } from '../transactions/AddTransactionModal';
import { useAddTransactionStore } from '../../store/addTransactionStore';
import { useAddTransactionKeyboard } from '../../hooks/useAddTransactionKeyboard';
import { useCommandPaletteStore } from '../../store/commandPaletteStore';
import { useCommandPaletteKeyboard } from '../../hooks/useCommandPaletteKeyboard';
import { Modal } from '../ui/Modal';
import { useScrollMemory } from '../../hooks/useScrollMemory';
import { Button } from '../ui/Button';
import { retryingImport } from '../../utils/retryingImport';
import { simpleModeRedirect, useHouseholdMode } from '../../hooks/useHouseholdMode';

// Out of the first download: fetched once the app is idle (so it's also kept for offline use)
// or when Search first opens, whichever comes first
const commandPalette = retryingImport(() => import('./CommandPalette'));
type PaletteComponent = ComponentType<{ isOpen: boolean; onClose: () => void }>;

/** Where opening the app lands: the root, which goes on to the dashboard */
const FRONT_DOOR = new Set(['/', '/dashboard']);

/**
 * The app's frame. In Household only mode (multi-user) it is only the simple household screen:
 * no sidebar, tab bar, search, guides or Add transaction, and every other page goes there.
 */
export function AppShell() {
  const mode = useHouseholdMode();
  if (mode.isLoading) return <ShellLoading />;
  if (mode.householdOnly) return <SimpleShell />;
  return <FullShell />;
}

function ShellLoading() {
  return (
    <div className="h-dvh flex items-center justify-center bg-page">
      <Loader2 size={32} className="animate-spin text-text-tertiary" aria-label="Loading" />
    </div>
  );
}

/** Household only mode: the simple screen and nothing else of the app */
function SimpleShell() {
  useUndoKeyboard();
  const { pathname } = useLocation();
  const mainScroll = useScrollMemory('main');
  const redirect = simpleModeRedirect(true, pathname);
  if (redirect) return <Navigate to={redirect} replace />;
  return (
    <div className="flex flex-col h-dvh bg-page overflow-hidden pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <SkipToContent />
      <ConnectionBanner />
      <main
        ref={mainScroll}
        id="main"
        tabIndex={-1}
        className="flex-1 min-h-0 overflow-y-auto focus:outline-none"
      >
        <Outlet />
      </main>
      <Toasts />
    </div>
  );
}

function FullShell() {
  useUndoKeyboard();
  useSafeModeKeyboard();
  useUpFreshness();
  useGuideKeyboard();
  useAddTransactionKeyboard();
  useCommandPaletteKeyboard();
  const { data: accounts = [], isLoading, isError } = useAccounts();
  const setupSkipped = usePreferencesStore((s) => s.setupSkipped);
  const isPhone = useIsPhone();
  const { pathname } = useLocation();
  const mainScroll = useScrollMemory('main');

  // Direct routes own their loading/error UI. Unmounting them on a shared account
  // retry remounts observers and can keep an initial failure in a fetch loop.
  if (isLoading && FRONT_DOOR.has(pathname)) {
    return (
      <div className="h-screen flex items-center justify-center bg-page">
        <Loader2 size={32} className="animate-spin text-text-tertiary" />
      </div>
    );
  }

  // A new budget opens on the welcome page, but only from the front door: a link to another
  // page (opened on a phone, or a second browser that hasn't seen "Skip for now") goes there
  if (!isError && accounts.length === 0 && !setupSkipped && FRONT_DOOR.has(pathname)) {
    return <Navigate to="/welcome" replace />;
  }

  if (isPhone) return <PhoneShell />;

  return (
    // A landscape iPhone is wide enough for this layout, so it keeps clear of the notch and
    // home bar too (viewport-fit=cover in index.html); elsewhere the insets are 0
    <div className="flex h-dvh bg-page overflow-hidden pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]">
      <SkipToContent />
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        {/* macOS desktop app: the window has no title bar, so this strip moves it */}
        <div
          aria-hidden
          className="mac-title-strip hidden mac-window:block h-10 shrink-0 drag-region"
        />
        <DemoBanner />
        <ConnectionBanner />
        <GuideBanner />
        <main
          ref={mainScroll}
          id="main"
          tabIndex={-1}
          className="flex-1 overflow-y-auto focus:outline-none"
        >
          <Outlet />
        </main>
      </div>
      <Toasts />
      <GuideTour />
      <GuidesDialog />
      <ShellAddTransaction />
      <ShellCommandPalette />
    </div>
  );
}

/**
 * The search palette (store/commandPaletteStore.ts opens it). If its code can't be fetched (the
 * device went offline before it was ever loaded) the shell stays up and says so; opening Search
 * again tries again.
 */
function ShellCommandPalette() {
  const open = useCommandPaletteStore((s) => s.open);
  const hide = useCommandPaletteStore((s) => s.hide);
  const [Palette, setPalette] = useState<PaletteComponent | null>(null);
  const [failed, setFailed] = useState(false);

  // Fetched in the background once the page has settled, while it can still be reached
  useEffect(() => {
    const t = setTimeout(commandPalette.warm, 3_000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open || Palette) return;
    let current = true;
    commandPalette.load().then(
      (m) => current && setPalette(() => m.default),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [open, Palette]);

  if (Palette) return <Palette isOpen={open} onClose={hide} />;
  const close = () => {
    hide();
    setFailed(false);
  };
  return (
    <Modal isOpen={open && failed} onClose={close} title="Search" size="sm">
      <p className="text-sm text-text-secondary">
        Search isn’t on this device yet, and Allotment can’t be reached to fetch it. It works once
        Allotment reconnects.
      </p>
      <div className="mt-4 flex justify-end">
        <Button onClick={close}>OK</Button>
      </div>
    </Modal>
  );
}

/** The one Add transaction dialog, for every page (store/addTransactionStore.ts opens it) */
function ShellAddTransaction() {
  const open = useAddTransactionStore((s) => s.open);
  const hide = useAddTransactionStore((s) => s.hide);
  return <AddTransactionModal isOpen={open} onClose={hide} />;
}

/**
 * The first thing Tab reaches: past the sidebar's links, straight to the page. It moves focus
 * rather than following "#main", which the desktop app's hash routing would read as a page.
 */
function SkipToContent() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-md focus:bg-surface focus:text-text focus:shadow-hover focus:outline-2 focus:outline-brand-600"
    >
      Skip to content
    </a>
  );
}

/**
 * Phones: a top bar with a menu button, and a tab bar at the foot for the everyday pages and
 * Add; the sidebar slides in as a drawer. Escape, the
 * backdrop, the close button or following a link closes it, and focus goes back to the
 * menu button. While it's open the page behind is inert.
 */
function PhoneShell() {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const phoneMain = useRef<HTMLElement>(null);
  const mainScroll = useScrollMemory('main');
  const refocusMenuButton = useRef(false);
  const location = useLocation();
  const showSearch = useCommandPaletteStore((s) => s.show);

  // Closing by hand (Escape, backdrop, close button) puts focus back on the menu button,
  // once the page behind is no longer inert
  const close = () => {
    refocusMenuButton.current = true;
    setOpen(false);
  };

  // Following a link in the drawer closes it, and so does starting a guide from it
  useEffect(() => setOpen(false), [location.pathname, location.search]);
  const touring = useGuideStore((s) => !!s.active);
  useEffect(() => {
    if (touring) setOpen(false);
  }, [touring]);

  useEffect(() => {
    if (!open) {
      if (refocusMenuButton.current) menuButton.current?.focus();
      refocusMenuButton.current = false;
      return;
    }
    document.querySelector<HTMLElement>('#app-sidebar a, #app-sidebar button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="flex flex-col h-dvh bg-page overflow-hidden">
      <SidebarDrawer open={open} onClose={close} />
      <div inert={open} className="flex-1 min-h-0 flex flex-col">
        {/* macOS desktop app (a narrow window): clear of the traffic lights, and moves the window.
            iPhone Home Screen app: keep controls clear of the status bar and notch. */}
        <header
          data-testid="phone-header"
          className="sticky top-0 z-30 isolate shrink-0 flex items-center gap-2 box-content h-12 pt-[env(safe-area-inset-top)] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] mac-window:pl-20 mac-window:drag-region bg-sidebar-bg border-b border-sidebar-border"
        >
          <button
            ref={menuButton}
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="app-sidebar"
            data-guide="nav.menu"
            className="p-2 max-md:min-w-11 max-md:min-h-11 flex items-center justify-center rounded-md text-sidebar-text-hi hover:bg-sidebar-hover no-drag-region"
          >
            <Menu size={20} />
          </button>
          <img src={logoUrl} alt="" className="w-6 h-6" />
          <BrandName className="text-base" textClassName="text-sidebar-text-hi" />
          <button
            type="button"
            onClick={showSearch}
            aria-label="Search"
            className="ml-auto p-2 min-w-11 min-h-11 flex items-center justify-center rounded-md text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-hi no-drag-region"
          >
            <Search size={18} aria-hidden />
          </button>
          <SafeModeButton className="relative p-2 min-w-11 min-h-11 flex items-center justify-center rounded-md text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-hi no-drag-region" />
        </header>
        <DemoBanner />
        <ConnectionBanner />
        <GuideBanner />
        <div className="relative flex-1 min-h-0 flex flex-col">
          <PullToRefresh scroller={phoneMain} />
          <main
            ref={(node) => {
              phoneMain.current = node;
              mainScroll(node);
            }}
            className="flex-1 min-h-0 overflow-y-auto pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
          >
            <Outlet />
          </main>
        </div>
        {/* Inert with the rest while the drawer is open */}
        <PhoneTabBar />
      </div>
      <Toasts aboveTabBar />
      <GuideTour />
      <GuidesDialog />
      <ShellAddTransaction />
      <ShellCommandPalette />
    </div>
  );
}
