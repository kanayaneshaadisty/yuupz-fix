# Pengembangan lokal

## Jalankan aplikasi

Gunakan Node.js 20.9+ dan npm:

```powershell
npm ci
$env:YUUPZ_LOCAL_PORT='3002'
npm run dev:local-mongo
```

Buka `http://localhost:3002`. Pakai `localhost`, bukan `127.0.0.1`: pemeriksaan origin pada endpoint yang mengubah data menganggap keduanya berbeda. Runner membuat MongoDB replika sementara di loopback, secret auth acak untuk proses ini, dan seed demo. Atlas serta `.env.local` tidak diperlukan. Tutup dengan Ctrl+C; data database sementara dibuang.

Jika halaman `/login` memuat ulang terus-menerus (termasuk saat E2E), hentikan server lalu hapus folder `next-local-memory-build-<port>` dan jalankan lagi.

Jika binary MongoDB belum tersedia di cache, `mongodb-memory-server` mengunduhnya saat pertama dijalankan. Dependency Node dan akses internet untuk unduhan awal tetap diperlukan.

Untuk memakai MongoDB sendiri, salin `.env.example` ke `.env.local`, tetapkan secret auth privat serta URI MongoDB replika yang memang disiapkan untuk pengembangan, lalu gunakan `npm run dev`. Jangan gunakan data nyata untuk pengembangan atau tes.

## Pemeriksaan

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e
```

E2E membuat instance MongoDB memory terpisah pada port 3100. Seed development tidak boleh dijalankan di luar development dan tidak mengganti kata sandi akun yang sudah ada.
