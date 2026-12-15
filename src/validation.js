import { z } from "zod";
import { ApiError } from "./errors.js";

const text = (min, max, label) =>
  z.string({ error: `${label} wajib diisi.` }).trim()
    .min(min, `${label} minimal ${min} karakter.`)
    .max(max, `${label} maksimal ${max} karakter.`);

const email = z.email("Format email belum benar.").max(200).transform((v) => v.toLowerCase());

export const registerBody = z.object({
  name: text(2, 60, "Nama"),
  email,
  password: z.string({ error: "Kata sandi wajib diisi." })
    .min(8, "Kata sandi minimal 8 karakter.").max(128, "Kata sandi maksimal 128 karakter."),
});

export const loginBody = z.object({ email, password: z.string({ error: "Kata sandi wajib diisi." }).min(1).max(128) });

const stop = z.object({
  day: z.int().min(1).max(30),
  name: text(2, 100, "Nama tempat"),
  note: z.string().trim().max(500).default(""),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const tripBody = z
  .object({
    title: text(3, 100, "Judul"),
    summary: z.string().trim().max(500).default(""),
    region: text(2, 60, "Wilayah"),
    days: z.int().min(1).max(30),
    isPublic: z.boolean().default(false),
    stops: z.array(stop).min(1, "Tambahkan minimal satu tempat.").max(60, "Maksimal 60 tempat."),
  })
  .refine((t) => t.stops.every((s) => s.day <= t.days), {
    path: ["stops"],
    message: "Hari pada tempat tidak boleh melebihi lama perjalanan.",
  });

export const listQuery = z.object({
  q: z.string().trim().max(60).optional(),
  maxDays: z.coerce.number().int().min(1).max(30).optional(),
  sort: z.enum(["newest", "popular"]).default("newest"),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  cursor: z.string().max(80).optional(),
});

export const syncBody = z.object({
  checkIns: z.array(
    z.object({ id: z.uuid(), stopId: z.int().positive(), checkedInAt: z.iso.datetime({ offset: true }) }),
  ).min(1).max(100, "Maksimal 100 check-in per pengiriman."),
});

/** ID pada URL. Nilai yang bukan angka diperlakukan sebagai data yang tidak ada. */
export function parseId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(404, "NOT_FOUND", "Rute tidak ditemukan.");
  return id;
}

export const encodeCursor = (values) => Buffer.from(values.join("_")).toString("base64url");

export function decodeCursor(cursor, length) {
  const values = Buffer.from(cursor, "base64url").toString().split("_").map(Number);
  if (values.length !== length || !values.every(Number.isSafeInteger)) {
    throw new ApiError(400, "BAD_CURSOR", "Cursor tidak valid.");
  }
  return values;
}
