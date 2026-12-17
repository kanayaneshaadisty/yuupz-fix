export default function StudentMaterialsLoading() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-7 px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10">
      <div className="space-y-3">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="h-9 w-64 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-muted" />
      </div>
      <div className="h-[28rem] animate-pulse rounded-2xl border border-border bg-card" />
    </div>
  );
}
