// Tes berjalan pada server dan PostgreSQL sungguhan. Seluruh tabel dikosongkan lebih dulu,
// jadi pakai database khusus tes.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, describe, it } from "node:test";

if (!/test/.test(new URL(process.env.DATABASE_URL ?? "x://x/").pathname)) {
  throw new Error('Demi keamanan, nama database tes harus mengandung kata "test".');
}
const { default: app } = await import("../src/app.js");
const { pool, query } = await import("../src/db.js");

let server, base;
before(async () => {
  await query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await pool.end();
});
beforeEach(() => query("TRUNCATE users, auth_attempts RESTART IDENTITY CASCADE"));

async function call(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, body: res.status === 204 ? null : await res.json() };
}

const register = async (name) =>
  (await call("POST", "/auth/register", { body: { name, email: `${name}@contoh.id`, password: "rahasia-123" } })).body.token;

const trip = (extra = {}) => ({
  title: "Jalan kota", region: "Yogyakarta", days: 2, isPublic: true,
  stops: [
    { day: 1, name: "Tugu", lat: -7.78, lng: 110.36 },
    { day: 2, name: "Keraton", lat: -7.8, lng: 110.36 },
  ],
  ...extra,
});
const create = async (token, extra) => (await call("POST", "/trips", { token, body: trip(extra) })).body;

describe("akun", () => {
  it("mendaftar lalu masuk, dan email tidak peka huruf besar", async () => {
    await register("andi");
    const res = await call("POST", "/auth/login", { body: { email: "ANDI@contoh.id", password: "rahasia-123" } });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.user.password_hash, undefined);
  });

  it("menolak email ganda dan kata sandi salah", async () => {
    await register("andi");
    const dup = await call("POST", "/auth/register", { body: { name: "Lain", email: "andi@contoh.id", password: "rahasia-123" } });
    assert.equal(dup.status, 409);
    const wrong = await call("POST", "/auth/login", { body: { email: "andi@contoh.id", password: "salah" } });
    assert.equal(wrong.status, 401);
  });

  it("membatasi percobaan masuk", async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await call("POST", "/auth/login", { body: { email: "x@contoh.id", password: "salah" } })).status);
    }
    assert.equal(statuses[9], 401);
    assert.equal(statuses[10], 429);
  });

  it("menolak token palsu", async () => {
    assert.equal((await call("GET", "/me/trips", { token: "bukan.token.asli" })).status, 401);
  });
});

describe("rute perjalanan", () => {
  it("membuat rute beserta tempatnya sesuai urutan", async () => {
    const res = await call("POST", "/trips", { token: await register("andi"), body: trip() });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.stops.map((s) => s.name), ["Tugu", "Keraton"]);
  });

  it("menjelaskan kolom yang salah", async () => {
    const token = await register("andi");
    const res = await call("POST", "/trips", { token, body: trip({ title: "", days: 1 }) });
    assert.equal(res.status, 422);
    assert.ok(res.body.error.fields.title);
  });

  it("menyembunyikan rute privat dari orang lain", async () => {
    const [andi, budi] = [await register("andi"), await register("budi")];
    const { id } = await create(andi, { isPublic: false });
    assert.equal((await call("GET", `/trips/${id}`, { token: andi })).status, 200);
    assert.equal((await call("GET", `/trips/${id}`, { token: budi })).status, 404);
    assert.equal((await call("GET", `/trips/${id}`)).status, 404);
    assert.equal((await call("POST", `/trips/${id}/copy`, { token: budi })).status, 404);
    assert.equal((await call("PUT", `/trips/${id}/like`, { token: budi })).status, 404);
    assert.equal((await call("GET", "/trips")).body.trips.length, 0);
  });

  it("hanya pemilik yang bisa menghapus", async () => {
    const [andi, budi] = [await register("andi"), await register("budi")];
    const { id } = await create(andi);
    assert.equal((await call("DELETE", `/trips/${id}`, { token: budi })).status, 404);
    assert.equal((await call("DELETE", `/trips/${id}`, { token: andi })).status, 204);
  });

  for (const sort of ["newest", "popular"]) {
    it(`menelusuri semua halaman tanpa ganda atau terlewat (${sort})`, async () => {
      const token = await register("andi");
      const ids = [];
      for (let i = 0; i < 7; i++) ids.push((await create(token)).id);
      await call("PUT", `/trips/${ids[2]}/like`, { token });
      const seen = [];
      let cursor = "";
      do {
        const { body } = await call("GET", `/trips?limit=3&sort=${sort}${cursor && `&cursor=${cursor}`}`);
        seen.push(...body.trips.map((t) => t.id));
        cursor = body.nextCursor;
      } while (cursor);
      assert.equal(seen.length, 7);
      assert.deepEqual([...seen].sort(), [...ids].sort());
      if (sort === "popular") assert.equal(seen[0], ids[2]);
    });
  }

  it("mencari judul dan wilayah, dan tanda persen dianggap teks biasa", async () => {
    const token = await register("andi");
    await create(token, { title: "Pantai selatan", region: "Bantul" });
    await create(token, { title: "Lereng Merapi", region: "Sleman" });
    const find = async (q) => (await call("GET", `/trips?q=${encodeURIComponent(q)}`)).body.trips.length;
    assert.equal(await find("pantai"), 1);
    assert.equal(await find("sleman"), 1);
    assert.equal(await find("%"), 0);
    assert.equal(await find("'; DROP TABLE trips; --"), 0);
  });

  it("menolak cursor rusak", async () => {
    assert.equal((await call("GET", "/trips?cursor=rusak")).status, 400);
  });
});

describe("salin rute dan suka", () => {
  it("menyalin rute menjadi milik sendiri dan privat", async () => {
    const [andi, budi] = [await register("andi"), await register("budi")];
    const original = await create(andi);
    const { status, body } = await call("POST", `/trips/${original.id}/copy`, { token: budi });
    assert.equal(status, 201);
    assert.equal(body.copiedFrom, original.id);
    assert.equal(body.isPublic, false);
    assert.equal(body.stops.length, 2);
    assert.equal((await call("GET", `/trips/${original.id}`)).body.copiesCount, 1);
  });

  it("menghitung suka satu kali walau dikirim bersamaan", async () => {
    const token = await register("andi");
    const { id } = await create(token);
    await Promise.all(Array.from({ length: 5 }, () => call("PUT", `/trips/${id}/like`, { token })));
    assert.equal((await call("GET", `/trips/${id}`)).body.likesCount, 1);
    await call("DELETE", `/trips/${id}/like`, { token });
    assert.equal((await call("DELETE", `/trips/${id}/like`, { token })).body.likesCount, 0);
  });
});

describe("sinkronisasi check-in", () => {
  const item = (stopId) => ({ id: randomUUID(), stopId, checkedInAt: "2026-12-15T08:00:00+07:00" });

  it("aman dikirim ulang", async () => {
    const token = await register("andi");
    const t = await create(token);
    const checkIns = [item(t.stops[0].id)];
    for (let i = 0; i < 2; i++) {
      const { body } = await call("POST", "/check-ins/sync", { token, body: { checkIns } });
      assert.deepEqual(body, { synced: [checkIns[0].id], rejected: [] });
    }
    assert.deepEqual((await call("GET", `/trips/${t.id}`, { token })).body.checkedStopIds, [t.stops[0].id]);
  });

  it("menolak tempat pada rute milik orang lain, dan tetap menyimpan yang sah", async () => {
    const [andi, budi] = [await register("andi"), await register("budi")];
    const mine = item((await create(budi)).stops[0].id);
    const notMine = item((await create(andi)).stops[0].id);
    const { body } = await call("POST", "/check-ins/sync", { token: budi, body: { checkIns: [mine, notMine] } });
    assert.deepEqual(body, { synced: [mine.id], rejected: [notMine.id] });
  });
});

it("menjawab JSON rusak dan alamat yang tidak ada dengan format error yang sama", async () => {
  const bad = await fetch(`${base}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, "BAD_JSON");
  assert.equal((await call("GET", "/tidak-ada")).body.error.code, "NOT_FOUND");
});
