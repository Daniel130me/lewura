export default function Loading() {
  return (
    <div className="mx-auto min-h-[60dvh] max-w-7xl animate-pulse px-5 py-14 sm:px-8">
      <div className="h-5 w-32 rounded bg-brand-soft" />
      <div className="mt-5 h-16 max-w-2xl rounded-xl bg-white" />
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div className="h-80 rounded-3xl bg-white" key={item} />
        ))}
      </div>
    </div>
  );
}
