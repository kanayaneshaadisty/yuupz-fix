# Yuupz LMS

Yuupz LMS adalah aplikasi belajar untuk satu sekolah. Alurnya menghubungkan pengaturan kelas, materi, tugas, nilai, kuis latihan, dan workbook.

## Peran

- **Admin** mengatur tahun ajaran, kelas, mata pelajaran, course, akun Guru/Siswa, dan keanggotaan course. Dashboard Admin menampilkan rekap nilai tugas per course tanpa nama siswa.
- **Guru** mengelola materi, tugas, kuis latihan, pengumuman, workbook, dan penilaian untuk course yang ditugaskan.
- **Siswa** membaca materi, mengumpulkan tugas, mengerjakan kuis latihan, dan melihat nilai serta umpan balik miliknya.

Semua batas akses diperiksa di server. Course yang tidak ditugaskan atau tidak diikuti tidak bisa dibuka dengan mengganti URL.

## Jalankan lokal

Perlu Node.js 20.9 atau lebih baru dan npm. Setelah memasang dependency, jalankan aplikasi dengan MongoDB replika sementara yang hanya mendengarkan di komputer sendiri:

```powershell
npm ci
$env:YUUPZ_LOCAL_PORT='3002'
npm run dev:local-mongo
```

Buka `http://localhost:3002` (pakai `localhost`, bukan `127.0.0.1`, agar penyimpanan data tidak ditolak pemeriksaan origin). MongoDB lokal disiapkan otomatis; Atlas dan `.env.local` tidak diperlukan untuk alur ini. Jika binary MongoDB belum ada di cache, proses pertama mengunduhnya. Hentikan dengan Ctrl+C. Database kembali kosong saat server dihentikan.

Akun demo tersedia di [docs/DEMO_ACCOUNTS.md](docs/DEMO_ACCOUNTS.md). Untuk MongoDB sendiri, lihat [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Cek perubahan

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e
```

E2E menyalakan MongoDB replika sementara sendiri pada port aplikasi 3100.

Mulai dari [indeks panduan](docs/INDEX.md).
