export default function Loading() {
  return (
    <div className="container page-section" aria-live="polite">
      <div className="stack">
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--text" />
        <div className="listing-grid">
          {[1, 2, 3].map((item) => <div className="skeleton skeleton--card" key={item} />)}
        </div>
      </div>
    </div>
  );
}
