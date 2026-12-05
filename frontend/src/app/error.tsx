"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Lewura page error:", error);
  }, [error]);

  return (
    <div className="container page-section">
      <div className="empty-state">
        <div className="empty-state__icon"><AlertCircle size={23} /></div>
        <h1>Something went wrong</h1>
        <p>We could not load this part of Lewura. Please try again.</p>
        <div className="row">
          <button className="btn" type="button" onClick={() => reset()}>Try again</button>
          <Link className="btn btn--outline" href="/">Go home</Link>
        </div>
      </div>
    </div>
  );
}
