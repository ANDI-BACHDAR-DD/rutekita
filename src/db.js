import pg from "pg";

// bigint dikirim sebagai string oleh PostgreSQL. ID di aplikasi ini jauh di bawah
// batas aman JavaScript, jadi diubah menjadi number.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5, // tiap instance serverless cukup memakai sedikit koneksi
  idleTimeoutMillis: 5_000,
  connectionTimeoutMillis: 8_000,
});

pool.on("error", (err) => console.error("Koneksi database terputus:", err.message));

export const query = (text, params) => pool.query(text, params);

/** Jalankan beberapa query sebagai satu kesatuan: semua berhasil atau semua batal. */
export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
