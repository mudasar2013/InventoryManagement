export default function Loading() {
  return (
    <main className="space-y-6" aria-busy="true" aria-label="Loading inventory">
      <div className="space-y-2">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-white" />
        <div className="h-4 w-full animate-pulse rounded bg-white/80" />
      </div>
      <div className="h-12 animate-pulse rounded-2xl bg-white shadow-sm" />
      <div className="space-y-3">
        <div className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
        <div className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
        <div className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
      </div>
    </main>
  );
}
