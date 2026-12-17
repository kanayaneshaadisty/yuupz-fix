export default function AssignmentsLoading() {
  return <AssignmentPageSkeleton />;
}

function AssignmentPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-7 px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10">
      <div className="space-y-3">
        <div className="h-3 w-36 animate-pulse rounded bg-muted" />
        <div className="h-9 w-56 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-muted" />
      </div>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-10 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
