'use client';

import { useEffect } from 'react';

/**
 * Reveal-on-scroll, ported from the prototype: elements with class `rv`
 * start hidden (opacity 0, translateY) and get `.on` when they enter the
 * viewport. The prototype ran this after every render; the React equivalent
 * watches the DOM with a MutationObserver so dynamically rendered cards
 * (stay grids, trips…) are covered too.
 */
export default function Reveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('on');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 },
    );

    const seen = new WeakSet<Element>();

    const observeAll = (): void => {
      document.querySelectorAll('.rv:not(.on)').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
    };

    observeAll();
    const mo = new MutationObserver(() => observeAll());
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
