# Struktur aplikasi

Yuupz memakai Next.js App Router, React, TypeScript, MongoDB, dan Better Auth.

| Bagian           | Tanggung jawab                                                   |
| ---------------- | ---------------------------------------------------------------- |
| `src/app`        | Halaman dan route API; memeriksa sesi sebelum meneruskan request |
| `src/features`   | UI, schema input, hooks, dan client API per alur pengguna        |
| `src/server`     | Izin, aturan bisnis, query MongoDB, dan orkestrasi               |
| `src/domain`     | Tipe dan aturan domain lintas fitur                              |
| `src/components` | Komponen UI dan shell bersama                                    |

Request API masuk ke route, membaca sesi, memvalidasi payload, lalu memanggil service server. Service memeriksa peran dan keanggotaan course sebelum repository membaca atau menulis data.

Alur yang tersedia: identitas dan login; pengaturan akademik; materi; tugas, nilai, dan umpan balik; kuis latihan; workbook; pengumuman dan kalender; dashboard per peran; landing publik lima bagian.

Admin membaca rekap nilai per course tanpa identitas siswa. Guru melihat ringkasan course yang ditugaskan. Siswa melihat kegiatan dan nilai miliknya. Untuk mengubah izin, periksa route dan service server, bukan hanya menu.
