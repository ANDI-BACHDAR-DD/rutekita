// Ukur kecepatan query daftar rute pada data besar. Pakai database kosong khusus benchmark.
import { readFile } from "node:fs/promises";
import { pool, query } from "../src/db.js";

const TRIPS = 200_000;
if (!/bench/.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error('Nama database harus mengandung kata "bench".');
await query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
await query("TRUNCATE users RESTART IDENTITY CASCADE");
await query("INSERT INTO users (name, email, password_hash) SELECT 'U' || i, 'u' || i || '@x.id', 'x' FROM generate_series(1, 1000) i");
await query(`INSERT INTO trips (user_id, title, region, days, is_public, likes_count)
  SELECT 1 + i % 1000, 'Rute ' || md5(i::text), (ARRAY['Sleman','Bantul','Kulon Progo','Gunungkidul'])[1 + i % 4], 1 + i % 5, true, i % 500
  FROM generate_series(1, ${TRIPS}) i`);
await query(`INSERT INTO stops (trip_id, position, day, name, lat, lng)
  SELECT t, p, 1, 'Tempat ' || p, -7.8, 110.4 FROM generate_series(1, ${TRIPS}) t, generate_series(1, 5) p`);
await query("VACUUM ANALYZE");

async function measure(label, sql, params = []) {
  await query(sql, params);
  const times = [];
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    await query(sql, params);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.log(`${label.padEnd(44)} median ${times[15].toFixed(2).padStart(8)} ms`);
}

const deep = TRIPS / 2;
await measure("Halaman pertama", "SELECT * FROM trips WHERE is_public ORDER BY id DESC LIMIT 12");
await measure(`OFFSET ${deep}`, `SELECT * FROM trips WHERE is_public ORDER BY id DESC LIMIT 12 OFFSET ${deep}`);
await measure("Cursor pada posisi yang sama", "SELECT * FROM trips WHERE is_public AND id < $1 ORDER BY id DESC LIMIT 12", [deep + 1]);

const search = "SELECT * FROM trips WHERE is_public AND (title || ' ' || region) ILIKE $1 ORDER BY id DESC LIMIT 12";
await measure("Cari kata langka, dengan index trigram", search, ["%abcde1%"]);
await query("DROP INDEX trips_search");
await measure("Cari kata langka, tanpa index", search, ["%abcde1%"]);
await pool.end();
