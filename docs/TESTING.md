# Pengujian

| Perintah            | Cakupan                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run lint`      | Aturan ESLint                                                           |
| `npm run typecheck` | TypeScript project                                                      |
| `npm test`          | Schema, izin role/course, login, seed, workbook, materi, kuis, kalender |
| `npm run build`     | Build Next.js                                                           |
| `npm run e2e`       | Browser Chromium dan MongoDB replika sementara di port 3100             |

E2E memeriksa landing lima bagian pada layar kecil, login tiga peran, akses API, setup kelas/course, rekap nilai Admin, nilai nol, isolasi course, workbook, materi, tugas, kuis latihan, dan pengumuman.

Tes browser memerlukan dependency, binary MongoDB (diunduh saat pertama kali bila belum tersimpan), dan Chromium Playwright. Hasil build saja tidak membuktikan alur database atau izin saat runtime.
