import express from "express";
import helmet from "helmet";
import { createToken, hashPassword, limitAttempts, optionalAuth, requireAuth, verifyPassword } from "./auth.js";
import { query } from "./db.js";
import { ApiError, errorHandler, notFound } from "./errors.js";
import * as trips from "./trips.js";
import { listQuery, loginBody, parseId, registerBody, syncBody, tripBody } from "./validation.js";

const app = express();
app.set("trust proxy", 1); // Vercel berada di depan aplikasi
app.use(helmet({ contentSecurityPolicy: false })); // CSP halaman diatur di vercel.json
app.use(express.json({ limit: "100kb" }));

const api = express.Router();
app.use("/api", api);

api.get("/health", async (req, res) => {
  await query("SELECT 1");
  res.json({ status: "ok" });
});

// --- Akun ---------------------------------------------------------------

api.post("/auth/register", async (req, res) => {
  const body = registerBody.parse(req.body);
  await limitAttempts(`register:${req.ip}`);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
    [body.name, body.email, await hashPassword(body.password)],
  );
  if (!rows[0]) throw new ApiError(409, "EMAIL_TAKEN", "Email ini sudah terdaftar. Silakan masuk.");
  res.status(201).json({ user: rows[0], token: await createToken(rows[0].id) });
});

// Dipakai saat email tidak terdaftar, agar lama jawaban tidak membocorkan email mana yang ada.
const dummyHash = hashPassword("akun-tidak-ada");

api.post("/auth/login", async (req, res) => {
  const body = loginBody.parse(req.body);
  await limitAttempts(`login:${req.ip}:${body.email}`);
  const { rows } = await query("SELECT id, name, email, password_hash FROM users WHERE email = $1", [body.email]);
  const valid = await verifyPassword(body.password, rows[0]?.password_hash ?? (await dummyHash));
  if (!rows[0] || !valid) throw new ApiError(401, "WRONG_CREDENTIALS", "Email atau kata sandi salah.");
  const { password_hash, ...user } = rows[0];
  res.json({ user, token: await createToken(user.id) });
});

// --- Rute perjalanan ----------------------------------------------------

api.get("/trips", async (req, res) => {
  const result = await trips.listPublicTrips(listQuery.parse(req.query));
  // Isinya sama untuk semua orang, jadi CDN boleh menyimpannya sebentar.
  res.set("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=60");
  res.json(result);
});

api.use(optionalAuth);
api.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

api.get("/trips/:id", async (req, res) => res.json(await trips.getTrip(parseId(req.params.id), req.userId)));

api.get("/me/trips", requireAuth, async (req, res) => res.json({ trips: await trips.listOwnTrips(req.userId) }));

api.post("/trips", requireAuth, async (req, res) => {
  res.status(201).json(await trips.createTrip(req.userId, tripBody.parse(req.body)));
});

api.delete("/trips/:id", requireAuth, async (req, res) => {
  await trips.deleteTrip(parseId(req.params.id), req.userId);
  res.status(204).end();
});

api.post("/trips/:id/copy", requireAuth, async (req, res) => {
  res.status(201).json(await trips.copyTrip(parseId(req.params.id), req.userId));
});

api.put("/trips/:id/like", requireAuth, async (req, res) => {
  res.json(await trips.setLike(parseId(req.params.id), req.userId, true));
});

api.delete("/trips/:id/like", requireAuth, async (req, res) => {
  res.json(await trips.setLike(parseId(req.params.id), req.userId, false));
});

api.post("/check-ins/sync", requireAuth, async (req, res) => {
  res.json(await trips.syncCheckIns(req.userId, syncBody.parse(req.body).checkIns));
});

app.use("/api", () => {
  throw notFound("Alamat API");
});
app.use(errorHandler);

export default app;
