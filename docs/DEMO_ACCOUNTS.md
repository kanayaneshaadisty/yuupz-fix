# Akun demo lokal

Akun berikut dibuat hanya dalam database sementara oleh `npm run dev:local-mongo` dan `npm run e2e`.

| Username    | Peran          | Kata sandi |
| ----------- | -------------- | ---------- |
| `admin`     | Admin          | `12121212` |
| `guru`      | Guru           | `12121212` |
| `siswa`     | Siswa          | `12121212` |
| `kepsek`    | Kepala Sekolah | `12121212` |
| `kurikulum` | Kurikulum      | `12121212` |

Seed juga membuat akun tambahan `guru2`–`guru5` dan `siswa2`–`siswa25` dengan kata sandi yang sama. Semua akun, nama, dan hasil kerja pada seed bersifat sintetis.

Setiap startup database demo menyiapkan satu tahun ajaran aktif, 5 kelas, 5 mata pelajaran, 10 course, 5 Guru, dan 25 Siswa (5 siswa per kelas). Setiap course berisi 8 materi, 5 tugas, 5 kuis latihan, 1 ujian online, dan 5 pengumuman. Sebagian materi masih draft atau belum selesai dibaca; tugas memiliki kiriman yang menunggu maupun sudah dinilai; kuis memiliki percobaan berlangsung, terkirim, dan belum dimulai; ujian tersebar pada jadwal mendatang, berlangsung, draft, dan hasil yang sudah atau belum dipublikasikan.

MongoDB memory digunakan pada alamat lokal dan isinya hilang saat server dihentikan. Untuk demo, Admin dapat melihat setup akademik dan rekap nilai, Guru mengelola materi/tugas, lalu Siswa membaca materi, mengirim tugas, mengerjakan kuis, dan melihat umpan balik.
