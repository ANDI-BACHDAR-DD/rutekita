import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound = (what = "Data") => new ApiError(404, "NOT_FOUND", `${what} tidak ditemukan.`);

/** Semua error keluar dalam bentuk yang sama: { error: { code, message, fields? } } */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join(".") || "body", i.message]));
    return res.status(422).json({ error: { code: "VALIDATION", message: "Data yang dikirim belum sesuai.", fields } });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: { code: "BAD_JSON", message: "Isi permintaan bukan JSON yang valid." } });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: { code: "TOO_LARGE", message: "Isi permintaan terlalu besar." } });
  }
  console.error(err); // detail hanya masuk log server, tidak dikirim ke pengguna
  res.status(500).json({ error: { code: "INTERNAL", message: "Terjadi kesalahan di server. Coba lagi." } });
}
