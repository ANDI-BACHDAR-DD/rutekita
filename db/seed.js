// Data contoh. Koordinat bersifat perkiraan dan hanya untuk demo, bukan untuk navigasi.
const s = (day, name, lat, lng, note = "") => ({ day, name, lat, lng, note });

export const seedTrips = [
  {
    title: "Sumbu Filosofi dengan jalan kaki", region: "Kota Yogyakarta", days: 1,
    summary: "Menyusuri garis lurus kota lama, dari Tugu sampai Taman Sari.",
    stops: [
      s(1, "Tugu Yogyakarta", -7.7829, 110.3671, "Mulai pagi, sebelum jalan ramai."),
      s(1, "Jalan Malioboro", -7.7926, 110.3658),
      s(1, "Pasar Beringharjo", -7.7987, 110.3655, "Cari sarapan di sisi barat pasar."),
      s(1, "Benteng Vredeburg", -7.8002, 110.3663),
      s(1, "Keraton Yogyakarta", -7.8053, 110.3642),
      s(1, "Taman Sari", -7.81, 110.3594),
    ],
  },
  {
    title: "Tiga candi di timur kota", region: "Sleman", days: 1,
    summary: "Naik bertahap dari dataran Prambanan ke bukit Candi Ijo untuk matahari terbenam.",
    stops: [
      s(1, "Candi Prambanan", -7.752, 110.4915, "Sisakan waktu untuk Candi Sewu di sisi utara."),
      s(1, "Ratu Boko", -7.7705, 110.4894),
      s(1, "Tebing Breksi", -7.7816, 110.5046),
      s(1, "Candi Ijo", -7.7838, 110.5119, "Datang sebelum sore untuk melihat matahari terbenam."),
    ],
  },
  {
    title: "Lereng Merapi dalam dua hari", region: "Sleman", days: 2,
    summary: "Museum, kebun, dan jejak erupsi di kaki gunung.",
    stops: [
      s(1, "Museum Ullen Sentalu", -7.5979, 110.4234),
      s(1, "Kaliurang", -7.596, 110.425, "Menginap di sini, udara malam cukup dingin."),
      s(2, "Museum Gunungapi Merapi", -7.6157, 110.4245),
      s(2, "Bunker Kaliadem", -7.5845, 110.448, "Cek status gunung sebelum berangkat."),
    ],
  },
  {
    title: "Selatan: pasir, pinus, dan makam raja", region: "Bantul", days: 2,
    summary: "Pantai di hari pertama, perbukitan Imogiri di hari kedua.",
    stops: [
      s(1, "Gumuk Pasir Parangkusumo", -8.017, 110.319),
      s(1, "Pantai Parangtritis", -8.0256, 110.3297),
      s(2, "Makam Raja Imogiri", -7.922, 110.396, "Siapkan tenaga, tangganya panjang."),
      s(2, "Hutan Pinus Mangunan", -7.9267, 110.4297),
      s(2, "Kebun Buah Mangunan", -7.9413, 110.4247),
    ],
  },
  {
    title: "Gua dan pantai Gunungkidul", region: "Gunungkidul", days: 3,
    summary: "Tiga hari di tanah kapur: gunung purba, sungai bawah tanah, lalu laut.",
    stops: [
      s(1, "Bukit Bintang", -7.8459, 110.4798),
      s(1, "Gunung Api Purba Nglanggeran", -7.8415, 110.543),
      s(2, "Gua Pindul", -7.9297, 110.6496),
      s(2, "Gua Jomblang", -8.0283, 110.6383, "Perlu pemandu, pesan lebih dulu."),
      s(3, "Pantai Baron", -8.1287, 110.5485),
      s(3, "Pantai Indrayanti", -8.1503, 110.6125),
    ],
  },
  {
    title: "Menoreh dari Sermo ke Nglinggo", region: "Kulon Progo", days: 2,
    summary: "Waduk, hutan, dan kebun teh di perbukitan barat.",
    stops: [
      s(1, "Waduk Sermo", -7.826, 110.1228),
      s(1, "Kalibiru", -7.807, 110.1287),
      s(2, "Kebun Teh Nglinggo", -7.6466, 110.1384, "Jalannya menanjak, periksa rem kendaraan."),
    ],
  },
  {
    title: "Fajar di Borobudur", region: "Magelang", days: 1,
    summary: "Matahari terbit dari bukit, lalu turun menyusuri garis tiga candi.",
    stops: [
      s(1, "Punthuk Setumbu", -7.6068, 110.181, "Berangkat dari Jogja sebelum subuh."),
      s(1, "Candi Borobudur", -7.6079, 110.2038),
      s(1, "Candi Pawon", -7.6061, 110.2195),
      s(1, "Candi Mendut", -7.6047, 110.23),
    ],
  },
  {
    title: "Kotagede sebelum makan siang", region: "Kota Yogyakarta", days: 1,
    summary: "Gang sempit, masjid tua, dan bengkel perak dalam setengah hari.",
    stops: [
      s(1, "Pasar Kotagede", -7.8281, 110.3996),
      s(1, "Masjid Gedhe Mataram", -7.8295, 110.3983, "Kenakan pakaian sopan."),
      s(1, "Kampung perak Kotagede", -7.8262, 110.3992),
    ],
  },
];
