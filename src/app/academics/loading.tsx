export default function AcademicsLoading() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10">
      <div role="status" aria-label="Memuat halaman akademik">
        <span className="sr-only">Memuat halaman akademik</span>
        <div aria-hidden="true" className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div aria-hidden="true" className="mt-4 h-9 w-60 animate-pulse rounded bg-muted" />
        <div aria-hidden="true" className="mt-3 h-5 max-w-2xl animate-pulse rounded bg-muted" />
        <div aria-hidden="true" className="mt-8 h-12 w-80 animate-pulse rounded-xl bg-muted" />
        <div
          aria-hidden="true"
          className="mt-5 h-80 animate-pulse rounded-2xl border border-border bg-card"
        />
      </div>
    </div>
  );
}
