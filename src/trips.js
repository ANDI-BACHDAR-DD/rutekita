import { query, transaction } from "./db.js";
import { notFound } from "./errors.js";
import { decodeCursor, encodeCursor } from "./validation.js";

// json_agg mengambil tempat sekaligus dengan rutenya, sehingga tidak ada query tambahan per rute.
const TRIP_COLUMNS = `
  t.id, t.title, t.summary, t.region, t.days, t.is_public AS "isPublic", t.copied_from AS "copiedFrom",
  t.likes_count AS "likesCount", t.copies_count AS "copiesCount", t.created_at AS "createdAt",
  json_build_object('id', u.id, 'name', u.name) AS author`;

const STOPS = `(SELECT coalesce(json_agg(json_build_object(
    'id', s.id, 'day', s.day, 'name', s.name, 'note', s.note, 'lat', s.lat, 'lng', s.lng) ORDER BY s.position), '[]')
  FROM stops s WHERE s.trip_id = t.id) AS stops`;

/**
 * Daftar rute publik dengan cursor. Halaman berikutnya dicari dari posisi terakhir,
 * bukan dengan OFFSET, sehingga halaman ke-1.000 secepat halaman pertama.
 */
export async function listPublicTrips({ q, maxDays, sort, limit, cursor }) {
  const where = ["t.is_public"];
  const params = [];
  const bind = (value) => `$${params.push(value)}`;

  if (q) where.push(`(t.title || ' ' || t.region) ILIKE ${bind(`%${q.replace(/[\\%_]/g, "\\$&")}%`)}`);
  if (maxDays) where.push(`t.days <= ${bind(maxDays)}`);

  const popular = sort === "popular";
  if (cursor) {
    if (popular) {
      const [likes, id] = decodeCursor(cursor, 2);
      where.push(`(t.likes_count, t.id) < (${bind(likes)}, ${bind(id)})`);
    } else {
      where.push(`t.id < ${bind(decodeCursor(cursor, 1)[0])}`);
    }
  }

  const { rows } = await query(
    `SELECT ${TRIP_COLUMNS}, ${STOPS}
     FROM trips t JOIN users u ON u.id = t.user_id
     WHERE ${where.join(" AND ")}
     ORDER BY ${popular ? "t.likes_count DESC, t.id DESC" : "t.id DESC"}
     LIMIT ${bind(limit + 1)}`, // satu baris ekstra menandakan masih ada halaman berikutnya
    params,
  );

  const trips = rows.slice(0, limit);
  const last = trips.at(-1);
  const nextCursor = rows.length > limit ? encodeCursor(popular ? [last.likesCount, last.id] : [last.id]) : null;
  return { trips, nextCursor };
}

export async function listOwnTrips(userId) {
  const { rows } = await query(
    `SELECT ${TRIP_COLUMNS}, ${STOPS}
     FROM trips t JOIN users u ON u.id = t.user_id
     WHERE t.user_id = $1 ORDER BY t.id DESC LIMIT 100`,
    [userId],
  );
  return rows;
}

/** Rute privat milik orang lain dijawab "tidak ditemukan" agar keberadaannya tidak bocor. */
export async function getTrip(id, userId = null) {
  const { rows } = await query(
    `SELECT ${TRIP_COLUMNS}, ${STOPS},
       EXISTS (SELECT 1 FROM likes l WHERE l.trip_id = t.id AND l.user_id = $2) AS liked,
       (SELECT coalesce(json_agg(c.stop_id), '[]') FROM check_ins c JOIN stops s ON s.id = c.stop_id
        WHERE s.trip_id = t.id AND c.user_id = $2) AS "checkedStopIds"
     FROM trips t JOIN users u ON u.id = t.user_id
     WHERE t.id = $1 AND (t.is_public OR t.user_id = $2)`,
    [id, userId],
  );
  if (!rows[0]) throw notFound("Rute");
  return rows[0];
}

const insertStops = (db, tripId, stops) =>
  db.query(
    `INSERT INTO stops (trip_id, position, day, name, note, lat, lng)
     SELECT $1, x.position, x.day, x.name, x.note, x.lat, x.lng
     FROM json_to_recordset($2) AS x(position smallint, day smallint, name text, note text, lat float8, lng float8)`,
    [tripId, JSON.stringify(stops.map((s, i) => ({ ...s, position: i + 1 })))],
  );

export async function createTrip(userId, trip) {
  const id = await transaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO trips (user_id, title, summary, region, days, is_public)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [userId, trip.title, trip.summary, trip.region, trip.days, trip.isPublic],
    );
    await insertStops(db, rows[0].id, trip.stops);
    return rows[0].id;
  });
  return getTrip(id, userId);
}

export async function deleteTrip(id, userId) {
  const { rowCount } = await query("DELETE FROM trips WHERE id = $1 AND user_id = $2", [id, userId]);
  if (!rowCount) throw notFound("Rute");
}

/** Salin rute orang lain beserta semua tempatnya menjadi rute privat milik pengguna. */
export async function copyTrip(id, userId) {
  const newId = await transaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO trips (user_id, title, summary, region, days, copied_from)
       SELECT $2, title, summary, region, days, id FROM trips
       WHERE id = $1 AND (is_public OR user_id = $2) RETURNING id`,
      [id, userId],
    );
    if (!rows[0]) throw notFound("Rute");
    await db.query(
      `INSERT INTO stops (trip_id, position, day, name, note, lat, lng)
       SELECT $2, position, day, name, note, lat, lng FROM stops WHERE trip_id = $1`,
      [id, rows[0].id],
    );
    await db.query("UPDATE trips SET copies_count = copies_count + 1 WHERE id = $1", [id]);
    return rows[0].id;
  });
  return getTrip(newId, userId);
}

/** Suka dan batal suka bersifat idempoten: mengirim dua kali tidak mengubah hitungan dua kali. */
export function setLike(id, userId, liked) {
  return transaction(async (db) => {
    const visible = await db.query("SELECT 1 FROM trips WHERE id = $1 AND (is_public OR user_id = $2)", [id, userId]);
    if (!visible.rowCount) throw notFound("Rute");
    const { rowCount } = liked
      ? await db.query("INSERT INTO likes (trip_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id, userId])
      : await db.query("DELETE FROM likes WHERE trip_id = $1 AND user_id = $2", [id, userId]);
    const { rows } = await db.query(
      `UPDATE trips SET likes_count = likes_count + $2 WHERE id = $1 RETURNING likes_count AS "likesCount"`,
      [id, liked ? rowCount : -rowCount],
    );
    return { liked, likesCount: rows[0].likesCount };
  });
}

/**
 * Terima check-in yang dicatat saat offline. Aman dikirim ulang: check-in yang sudah
 * tersimpan tetap dilaporkan sebagai "synced". Tempat di luar rute milik pengguna ditolak.
 */
export async function syncCheckIns(userId, checkIns) {
  const stopIds = checkIns.map((c) => c.stopId);
  await query(
    `INSERT INTO check_ins (id, user_id, stop_id, checked_in_at)
     SELECT x.id, $1, x.stop_id, x.at
     FROM unnest($2::uuid[], $3::bigint[], $4::timestamptz[]) AS x(id, stop_id, at)
     JOIN stops s ON s.id = x.stop_id
     JOIN trips t ON t.id = s.trip_id AND t.user_id = $1
     ON CONFLICT DO NOTHING`,
    [userId, checkIns.map((c) => c.id), stopIds, checkIns.map((c) => c.checkedInAt)],
  );
  const { rows } = await query(
    "SELECT stop_id FROM check_ins WHERE user_id = $1 AND stop_id = ANY($2::bigint[])",
    [userId, stopIds],
  );
  const saved = new Set(rows.map((r) => r.stop_id));
  return {
    synced: checkIns.filter((c) => saved.has(c.stopId)).map((c) => c.id),
    rejected: checkIns.filter((c) => !saved.has(c.stopId)).map((c) => c.id),
  };
}
