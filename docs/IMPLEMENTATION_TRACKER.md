# Cakupan aplikasi

Aplikasi menyediakan satu alur belajar untuk Admin, Guru, dan Siswa.

- Login tertutup dengan username dan logout.
- Pengaturan tahun ajaran, kelas, mata pelajaran, course, akun Guru/Siswa, dan keanggotaan course.
- Materi, lampiran, tugas, pengumpulan, nilai, umpan balik, kuis latihan, workbook, pengumuman, dan kalender.
- Dashboard per peran serta rekap nilai Admin yang hanya menampilkan agregat per course.
- Landing publik lima bagian dengan navigasi dan animasi responsif.
- Seed lokal sintetis dan E2E menggunakan MongoDB sementara.

Seed development tidak memigrasikan database lama. Jalankan demo pada MongoDB sementara dengan `npm run dev:local-mongo`.
