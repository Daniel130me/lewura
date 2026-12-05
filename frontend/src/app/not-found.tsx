import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container page-section">
      <div className="empty-state">
        <div className="empty-state__icon"><SearchX size={23} /></div>
        <h1>We could not find that page</h1>
        <p>The link may be old, or the page may have moved.</p>
        <Link className="btn" href="/">Back to Lewura</Link>
      </div>
    </div>
  );
}
