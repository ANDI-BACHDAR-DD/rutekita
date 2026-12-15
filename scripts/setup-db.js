// Buat tabel, lalu isi data contoh jika belum ada rute. Aman dijalankan berulang kali.
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { hashPassword } from "../src/auth.js";
import { pool, query } from "../src/db.js";
import { seedTrips } from "../db/seed.js";
import { createTrip } from "../src/trips.js";
import { tripBody } from "../src/validation.js";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL belum diisi. Salin .env.example menjadi .env lalu lengkapi.");
  process.exit(1);
}

await query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
console.log("Tabel siap.");

const { rows } = await query("SELECT EXISTS (SELECT 1 FROM trips) AS filled");
if (rows[0].filled || process.argv.includes("--no-seed")) {
  console.log("Data contoh dilewati.");
} else {
  // Kata sandi acak: akun ini hanya pemilik data contoh, bukan untuk dipakai masuk.
  const user = await query(
    `INSERT INTO users (name, email, password_hash) VALUES ('Tim Rutekita', 'demo@rutekita.invalid', $1)
     ON CONFLICT (email) DO UPDATE SET name = excluded.name RETURNING id`,
    [await hashPassword(randomBytes(24).toString("hex"))],
  );
  for (const trip of seedTrips.toReversed()) {
    await createTrip(user.rows[0].id, tripBody.parse({ ...trip, isPublic: true }));
  }
  console.log(`${seedTrips.length} rute contoh ditambahkan.`);
}
await pool.end();
