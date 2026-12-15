# Menayangkan Rutekita

Versi yang sedang tayang memakai Vercel dan Supabase, dan setiap `git push` ke `main` otomatis tayang. Panduan ini untuk membuat salinan baru dari nol dengan Neon. Database PostgreSQL apa pun bisa dipakai selama `DATABASE_URL` terisi.

Perlu akun GitHub, akun Vercel, dan Node.js 22. Semua langkah dijalankan dari folder proyek.

## 1. Unggah ke GitHub

```bash
npm install
git init -b main
git add .
git status            # pastikan .env TIDAK ada di daftar
git commit -m "Versi awal Rutekita"
gh repo create rutekita --public --source . --push
```

Tanpa GitHub CLI: buat repo kosong bernama `rutekita` di github.com, lalu ikuti perintah `git remote add` dan `git push` yang ditampilkan.

## 2. Hubungkan ke Vercel

1. Di vercel.com pilih **Add New**, **Project**, lalu impor repo `rutekita`.
2. Framework terdeteksi sebagai Express. Jangan ubah pengaturan build.
3. Tambahkan Environment Variable `JWT_SECRET`. Isinya hasil dari `openssl rand -hex 32`.
4. Klik **Deploy**. Halaman akan tampil, tetapi daftar rute masih error karena database belum ada.

## 3. Tambahkan database

1. Di proyek Vercel buka **Storage**, buat database **Neon** (Postgres), dan hubungkan ke proyek. `DATABASE_URL` terisi otomatis.
2. Ambil pengaturannya ke komputer, lalu buat tabel dan data contoh:

```bash
npx vercel link
npx vercel env pull .env
npm run db:setup
```

3. Di Vercel buka **Deployments**, pilih yang terbaru, lalu **Redeploy**.

Jika `JWT_SECRET` tidak ikut terunduh karena ditandai sensitif, tambahkan sendiri ke `.env`.

## 4. Periksa

- `https://NAMA-PROYEK.vercel.app/api/health` menjawab `{"status":"ok"}`
- Halaman utama menampilkan 8 rute contoh
- Buat akun, salin satu rute, lalu check-in
- Tab **Actions** di GitHub menunjukkan tes berwarna hijau

Setelah ini, setiap `git push` ke `main` otomatis tayang.

## Jika bermasalah

| Gejala | Penyebab dan cara memperbaiki |
| --- | --- |
| `/api/health` menjawab 500 | `DATABASE_URL` belum ada, atau belum redeploy setelah database dihubungkan |
| Daftar rute error, tetapi health baik | Tabel belum dibuat. Jalankan `npm run db:setup` |
| Gagal masuk atau buat akun | `JWT_SECRET` kosong atau kurang dari 32 karakter |

Detail error ada di Vercel, menu **Logs**.
