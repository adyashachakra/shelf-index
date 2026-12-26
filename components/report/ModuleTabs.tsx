'use client';

import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface ModuleTab {
  id: string;
  label: string;
  /** A planned module: shown in the bar, marked as planned. */
  planned?: boolean;
  node: ReactNode;
}

/**
 * The report as the approved app: one module per tab, with the tab bar kept in view.
 *
 * Every panel stays in the page (inactive ones are display:none on screen), so printing, in-page find
 * and evidence links keep working. A link to any id inside a panel (for example #answer-G3 or
 * #fix-list) opens that panel and scrolls to it. Arrow keys move between tabs.
 */
export function ModuleTabs({ tabs, actions, before }: { tabs: ModuleTab[]; actions?: ReactNode; before?: ReactNode }) {
  const [active, setActive] = useState(tabs[0].id);
  const bar = useRef<HTMLDivElement | null>(null);

  const open = useCallback(
    (hash: string, scroll: boolean) => {
      const id = decodeURIComponent(hash.replace(/^#/, ''));
      if (!id) return;
      const tab = tabs.find((t) => t.id === id);
      if (tab) {
        setActive(tab.id);
        if (scroll) window.scrollTo({ top: 0 });
        return;
      }
      const target = document.getElementById(id);
      const panel = target?.closest<HTMLElement>('[data-module]');
      if (target && panel?.dataset.module) {
        setActive(panel.dataset.module);
        window.setTimeout(() => target.scrollIntoView({ block: 'start' }), 0);
      }
    },
    [tabs],
  );

  useEffect(() => {
    open(window.location.hash, false);
    const onHash = () => open(window.location.hash, true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [open]);

  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && bar.current) {
      const b = bar.current.getBoundingClientRect();
      const l = el.getBoundingClientRect();
      if (l.left < b.left || l.right > b.right) bar.current.scrollBy({ left: l.left - b.left - 24, behavior: 'smooth' });
    }
  }, [active]);

  function select(id: string) {
    setActive(id);
    history.replaceState(null, '', `#${id}`);
    const top = document.querySelector<HTMLElement>('.si-report')?.offsetTop ?? 0;
    if (window.scrollY > top) window.scrollTo({ top });
  }

  function onKey(event: { key: string; preventDefault(): void }) {
    const i = tabs.findIndex((t) => t.id === active);
    let next = -1;
    if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    event.preventDefault();
    select(tabs[next].id);
    bar.current?.querySelector<HTMLElement>(`#t-${tabs[next].id}`)?.focus();
  }

  return (
    <>
      <nav className="si-tabs no-print" aria-label="Report modules">
        <div className="si-wrap si-tabs-row">
          <div ref={bar} className="si-tabs-in" role="tablist" aria-label="Report modules" onKeyDown={onKey}>
            {tabs.map((t) => (
              <button
                key={t.id}
                id={`t-${t.id}`}
                type="button"
                role="tab"
                aria-selected={t.id === active}
                aria-controls={t.id}
                tabIndex={t.id === active ? 0 : -1}
                className={t.planned ? 'planned' : ''}
                onClick={() => select(t.id)}
              >
                {t.label}
                {t.planned ? <span className="sr-only"> (planned)</span> : null}
              </button>
            ))}
          </div>
          {actions ? <div className="si-tabs-actions">{actions}</div> : null}
        </div>
      </nav>
      <div className="si-wrap si-report-body">
      {before}
      {tabs.map((t) => (
        <section
          key={t.id}
          id={t.id}
          data-module={t.id}
          role="tabpanel"
          aria-labelledby={`t-${t.id}`}
          className={`si-module${t.id === active ? ' on' : ''}`}
        >
          {t.node}
        </section>
      ))}
      </div>
    </>
  );
}
