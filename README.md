# Rutekita

REST API dan web untuk berbagi itinerary perjalanan. Pengguna bisa mencari rute, menyalinnya menjadi milik sendiri, lalu check-in di tiap tempat walau sedang tanpa sinyal.

**Coba langsung:** [rutekita-five.vercel.app](https://rutekita-five.vercel.app). Dokumentasi API: [rutekita-five.vercel.app/docs.html](https://rutekita-five.vercel.app/docs.html).

![Tampilan Rutekita](docs/tampilan.png)

**Teknologi:** Node.js 22, Express 5, PostgreSQL, Zod, JWT. Web memakai JavaScript tanpa framework.

## Yang dikerjakan back end

| Kebutuhan | Solusi | Letak |
| --- | --- | --- |
| Daftar rute tetap cepat saat data besar | Pagination cursor dan index parsial | `src/trips.js`, `db/schema.sql` |
| Pencarian sebagian kata | Index trigram PostgreSQL | `db/schema.sql` |
| Rute dan tempatnya diambil sekaligus | `json_agg`, tanpa query per rute | `src/trips.js` |
| Salin rute tidak boleh setengah jadi | Transaksi database | `copyTrip` |
| Check-in offline tidak ganda saat dikirim ulang | ID dibuat di perangkat, operasi idempoten | `syncCheckIns` |
| Rute privat tidak bocor | Kepemilikan dicek di query, dijawab 404 | `getTrip` |
| Kata sandi dan percobaan masuk | scrypt, batas 10 kali per 15 menit | `src/auth.js` |

## Hasil pengukuran

Diukur pada PostgreSQL 16 lokal dengan 200.000 rute dan 1 juta tempat, median 30 kali. Angkanya berbeda di tiap mesin. Ulangi dengan `npm run bench`.

| Query | Sebelum | Sesudah |
| --- | --- | --- |
| Membuka halaman jauh (posisi ke-100.000) | 10,96 ms dengan OFFSET | 0,32 ms dengan cursor |
| Mencari kata langka | 135,31 ms tanpa index | 0,30 ms dengan index trigram |

## Menjalankan di komputer sendiri

Perlu Node.js 22 dan PostgreSQL.

```bash
npm install
cp .env.example .env      # isi DATABASE_URL dan JWT_SECRET
npm run db:setup          # buat tabel dan data contoh
npm run dev               # http://localhost:3000
```

Tes memakai database terpisah yang namanya harus mengandung kata "test":

```bash
createdb rutekita_test
DATABASE_URL=postgres://localhost/rutekita_test JWT_SECRET=khusus-tes-0123456789-0123456789 npm test
```

Dokumentasi API ada di `/docs.html`. Cara menayangkan ke Vercel ada di [docs/PANDUAN-DEPLOY.md](docs/PANDUAN-DEPLOY.md).

## Penayangan

- **Vercel** menjalankan `src/app.js` sebagai Function di Singapura dan melayani `public/` lewat CDN.
- **Supabase** menyimpan PostgreSQL di region yang sama. Tabel berada di skema `rutekita` yang tidak dibuka lewat Data API, dan aplikasi memakai role khusus yang hanya boleh membaca dan mengubah data.
- Cron harian memanggil `/api/health` agar database paket gratis tetap aktif.

## Batasan

- Token disimpan di localStorage agar API yang sama mudah dipakai aplikasi mobile. Untuk web saja, cookie httpOnly lebih aman.
- Jarak dihitung garis lurus. Koordinat data contoh bersifat perkiraan.
- Belum ada reset kata sandi dan verifikasi email.

## Catatan pengembangan

Versi awal dibuat dengan bantuan AI coding assistant (Claude). Pengembangan lanjutan tercatat di riwayat commit.
