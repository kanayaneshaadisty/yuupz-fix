export default function UsersLoading() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10">
      <div aria-label="Memuat halaman pengguna" role="status">
        <span className="sr-only">Memuat halaman pengguna</span>
        <div aria-hidden="true" className="h-4 w-28 animate-pulse rounded bg-muted" />
        <div aria-hidden="true" className="mt-4 h-9 w-64 animate-pulse rounded bg-muted" />
        <div aria-hidden="true" className="mt-3 h-5 max-w-xl animate-pulse rounded bg-muted" />
        <div
          aria-hidden="true"
          className="mt-8 h-72 animate-pulse rounded-2xl border border-border bg-card"
        />
      </div>
    </div>
  );
}
