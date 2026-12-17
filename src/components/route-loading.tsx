export function RouteLoading({ label }: { label: string }) {
  return (
    <main
      aria-busy="true"
      aria-label={label}
      className="flex min-h-screen items-center justify-center px-5"
    >
      <div
        className="flex items-center gap-3 text-sm font-medium text-muted-foreground"
        role="status"
      >
        <span className="size-2.5 animate-pulse rounded-full bg-primary" />
        {label}
      </div>
    </main>
  );
}
