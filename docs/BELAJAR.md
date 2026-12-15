# Menguasai kode ini

Baca berurutan. Targetnya: kamu bisa menjawab tanpa membuka kode.

## Pertanyaan yang mungkin muncul

**Kenapa cursor, bukan OFFSET?** (`listPublicTrips`)
OFFSET 100.000 membuat database membaca lalu membuang 100.000 baris. Cursor langsung melompat ke ID terakhir lewat index. Cursor juga tidak menampilkan data ganda saat ada rute baru. Kekurangannya: tidak bisa lompat ke halaman tertentu.

**Kenapa mengambil `limit + 1` baris?**
Baris ekstra menandakan masih ada halaman berikutnya, tanpa perlu `COUNT(*)`.

**Apa itu masalah N+1 dan bagaimana dihindari?** (`STOPS`)
Jika tempat diambil satu query per rute, 12 rute berarti 13 query. Di sini `json_agg` mengambil semuanya dalam satu query.

**Kenapa salin rute memakai transaksi?** (`copyTrip`, `transaction`)
Ada tiga perubahan: rute baru, tempatnya, dan hitungan salinan. Jika salah satu gagal, semuanya dibatalkan.

**Apa arti idempoten pada check-in?** (`syncCheckIns`)
Sinyal bisa putus setelah server menyimpan tetapi sebelum ponsel menerima jawaban. Ponsel akan mengirim ulang. Karena ID dibuat di ponsel dan ada `ON CONFLICT DO NOTHING`, hasilnya tetap satu data.

**Kenapa rute privat dijawab 404, bukan 403?** (`getTrip`)
403 memberi tahu bahwa rutenya ada. 404 tidak membocorkan apa pun.

**Bagaimana kata sandi disimpan?** (`hashPassword`)
Di-hash dengan scrypt dan salt acak. scrypt sengaja lambat dan boros memori agar sulit ditebak massal.

**Kenapa batas percobaan masuk disimpan di database?** (`limitAttempts`)
Di Vercel ada banyak instance yang memorinya terpisah, jadi hitungan di memori tidak akurat.

**Bagaimana mencegah SQL injection dan XSS?**
Nilai selalu dikirim sebagai parameter `$1`. Di web, teks pengguna dipasang sebagai teks lewat `h()`, bukan HTML.

## Kerjakan sendiri

Fitur ini sengaja belum ada. Kerjakan minimal satu, dengan commit terpisah, supaya ada bagian yang benar-benar buatanmu.

1. **Cari berdasarkan nama tempat.** Mencari "Prambanan" seharusnya menemukan "Tiga candi di timur kota". Petunjuk: `EXISTS` ke tabel `stops`, tambah index trigram, lalu tulis tesnya.
2. **Ubah rute** dengan `PUT /api/trips/:id`. Petunjuk: hanya pemilik, ganti semua tempat di dalam satu transaksi. Pikirkan apa yang terjadi pada check-in yang sudah ada.
3. **Form buat rute** di web. API-nya sudah tersedia di `POST /api/trips`.
4. **Aplikasi Flutter kecil** yang menampilkan daftar rute dari API ini.
