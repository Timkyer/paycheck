import path from "path";
import dotenv from "dotenv";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";

import chatRouter from "./routes/chat";
import jobsRouter from "./routes/jobs";
import voiceRouter from "./routes/voice";
import dbRouter from "./routes/db";
import generateRouter from "./routes/generate";
import emailRouter from "./routes/email";
import pdfRouter from "./routes/pdf";
import applicationsRouter from "./routes/applications";
import ninaRouter from "./routes/nina";
import parseRouter from "./routes/parse";

// .env sauber laden
dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
});

// Debug
console.log("==================================");
console.log("ENV DEBUG");
console.log("process.cwd():", process.cwd());
console.log("PORT aus env:", process.env.PORT);
console.log("OPENAI KEY geladen:", !!process.env.OPENAI_API_KEY);
console.log("JOOBLE KEY geladen:", !!process.env.JOOBLE_API_KEY);
console.log("JOB PROVIDER:", process.env.JOB_PROVIDER || "nicht gesetzt");
console.log("SUPABASE:", !!process.env.SUPABASE_URL ? "konfiguriert" : "nicht konfiguriert");
console.log("==================================");

// App erstellen
const app = express();

// CORS Setup
const ALLOWED_ORIGINS = [
  "http://localhost:5172",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
  "http://localhost:5177",
  "http://localhost:5178",
  "http://localhost:5179",
  "http://localhost:5180",
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        console.warn("CORS blockiert:", origin);
        callback(new Error(`CORS blockiert für Origin: ${origin}`));
      }
    },
    credentials: true,
  })
);

// Middleware
app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: true }));

// Logging
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`📡 ${req.method} ${req.url}`);
  next();
});

// Health / Root
app.get("/", (_req: Request, res: Response) => {
  res.json({
    success: true,
    status: "Novara API läuft 🚀",
    port: process.env.PORT || "3003",
  });
});

// API Routes
app.use("/api/chat", chatRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/voice", voiceRouter);
app.use("/api/db", dbRouter);
app.use("/api/generate", generateRouter);
app.use("/api/email", emailRouter);
app.use("/api/pdf", pdfRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/nina", ninaRouter);
app.use("/api/parse", parseRouter);

// 404
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: "Route nicht gefunden",
  });
});

// Error Handler
app.use(
  (err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error("🔥 Server Error:", err);

    res.status(500).json({
      success: false,
      error: "Interner Serverfehler",
      message: err?.message || "Unknown error",
    });
  }
);

// Port
const PORT = Number(process.env.PORT || 3003);

// Server starten
const server = app.listen(PORT, () => {
  console.log("==================================");
  console.log(`🚀 Server läuft auf Port ${PORT}`);
  console.log(`🌐 http://localhost:${PORT}`);
  console.log("==================================");
});

// Falls Port belegt ist
server.on("error", (err: any) => {
  console.error("🔥 Listen Error:", err);

  if (err?.code === "EADDRINUSE") {
    console.error(`❌ Port ${PORT} ist bereits belegt.`);
    console.error("👉 Stoppe alte Node-Prozesse oder nutze einen anderen Port.");
  }
});