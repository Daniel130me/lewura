"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const STEPS = [
  ["Find your stay", "Search by location, dates, guests and budget."],
  [
    "Make it yours",
    "Add airport pickup, transport and other available services.",
  ],
  [
    "Travel with confidence",
    "Keep your booking details and support information together in My Trip.",
  ],
] as const;

export function PrototypeTimeline() {
  const timelineRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    function updateTimeline() {
      const timeline = timelineRef.current;
      const progress = progressRef.current;
      if (!timeline || !progress) return;

      const rect = timeline.getBoundingClientRect();
      const trigger = window.innerHeight * 0.62;
      const height = Math.max(1, rect.height - 52);
      const percentage = Math.min(
        1,
        Math.max(0, (trigger - rect.top - 24) / height),
      );
      progress.style.height = `${percentage * height}px`;
      timeline.querySelectorAll<HTMLElement>(".tls").forEach((step) => {
        step.classList.toggle(
          "on",
          step.getBoundingClientRect().top + 20 <= trigger,
        );
      });
    }

    updateTimeline();
    window.addEventListener("scroll", updateTimeline, { passive: true });
    window.addEventListener("resize", updateTimeline);
    return () => {
      window.removeEventListener("scroll", updateTimeline);
      window.removeEventListener("resize", updateTimeline);
    };
  }, []);

  return (
    <section className="w" id="how">
      <div className="hw">
        <div className="hwt">
          <h2>Your trip, made simple.</h2>
          <p className="mut">
            Book your stay, add the services you need, and manage everything in
            one place.
          </p>
          <Link className="btn" href="/#stays">
            Start planning
          </Link>
        </div>
        <div className="tl" ref={timelineRef}>
          <span className="tlb" />
          <span className="tlp" ref={progressRef} />
          {STEPS.map(([title, copy], index) => (
            <div className="tls" key={title}>
              <b>{index + 1}</b>
              <div>
                <h3>{title}</h3>
                <p className="mut">{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
