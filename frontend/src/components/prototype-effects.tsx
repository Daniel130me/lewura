"use client";

import { useEffect } from "react";

/** Restores the prototype's staggered reveal behavior for server-rendered sections. */
export function PrototypeEffects() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1 },
    );

    const observeReveals = () => {
      document
        .querySelectorAll<HTMLElement>(".rv:not(.in)")
        .forEach((item) => observer.observe(item));
    };

    observeReveals();
    const mutationObserver = new MutationObserver(observeReveals);
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      observer.disconnect();
    };
  }, []);

  return null;
}
