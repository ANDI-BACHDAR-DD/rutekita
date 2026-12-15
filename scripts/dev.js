// Server lokal. Di Vercel, folder public/ dilayani CDN dan src/app.js menjadi Function.
import express from "express";
import app from "../src/app.js";

const port = process.env.PORT ?? 3000;
const server = express();
server.use(express.static("public"));
server.use(app);
server.listen(port, () => console.log(`Rutekita berjalan di http://localhost:${port}`));
