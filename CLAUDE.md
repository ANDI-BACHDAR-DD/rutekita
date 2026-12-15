# Panduan untuk AI coding assistant

Rutekita: REST API itinerary (Node.js 22, Express 5, PostgreSQL) dengan web tanpa framework.

## Struktur
- `src/app.js`: semua alamat API. Diekspor default karena Vercel menjalankannya sebagai Function.
- `src/trips.js`: query rute, salin, suka, check-in. SQL ditulis langsung, tanpa ORM.
- `src/auth.js`, `src/validation.js`, `src/errors.js`, `src/db.js`
- `db/schema.sql`: skema idempoten. `db/seed.js`: data contoh.
- `public/`: web statis. Di Vercel dilayani CDN, bukan Express.
- `test/api.test.js`: tes terhadap PostgreSQL sungguhan.

## Aturan
- Selalu pakai parameter query (`$1`), jangan menyisipkan nilai ke SQL.
- Setiap akses rute harus memeriksa `is_public OR user_id`. Data yang tidak boleh dilihat dijawab 404.
- Setiap input divalidasi dengan Zod di `src/validation.js`.
- Di web, buat elemen lewat `h()`. Jangan memakai `innerHTML`.
- Teks antarmuka dan komentar memakai Bahasa Indonesia yang singkat.
- Perubahan API harus disertai tes dan pembaruan `public/openapi.json`.
- Jalankan `npm test` sebelum commit. Jangan pernah commit file `.env`.

## Cara membantu
Pemilik proyek sedang belajar dan harus bisa menjelaskan kode ini saat wawancara. Jelaskan alasan tiap perubahan, dan untuk fitur di `docs/BELAJAR.md` beri petunjuk lebih dulu sebelum menuliskan jawabannya.
