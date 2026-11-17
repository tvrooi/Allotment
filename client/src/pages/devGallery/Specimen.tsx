import { useId, type ReactNode } from 'react';

/** One control's card on the controls gallery: a section named by its heading */
export function GalleryCard({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="bg-surface rounded-lg p-4 md:p-6">
      <h2 id={headingId} className="text-base font-medium text-text mb-4">
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/**
 * One state of a control. Gallery specs find a row by role and name: a group named
 * "<Control>, <State>", for example "Switch, Disabled".
 */
export function Specimen({
  control,
  state,
  children,
}: {
  control: string;
  state: string;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={`${control}, ${state}`} className="flex items-center gap-4">
      <span className="w-24 shrink-0 text-sm font-medium text-text-secondary">{state}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
