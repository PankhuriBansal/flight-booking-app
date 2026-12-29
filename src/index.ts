import express from "express";
import type { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import cors from "cors";

import { pool } from "./db.js";
import { CORS_ORIGIN } from "./config.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import flightsRouter from "./routes/flights.js";
import bookingsRouter from "./routes/bookings.js";

const app = express();
const PORT = process.env.PORT || 3000;

// const x: number = "hello";

app.use(helmet());
app.use(
  cors({
    origin: CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  }),
);

// 1. Health checks: logger aur rate limiter se PEHLE
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.get("/health/ready", async (_req: Request, res: Response) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

// 2. Logger, rate limiter, body parser
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`${req.method} ${req.url}`);
  next();
});
app.use(apiLimiter);
app.use(express.json({ limit: "10kb" }));

// 3. Routes
app.get("/hello", (_req: Request, res: Response) => {
  res.json({ message: "Hello from flight booking api" });
});
app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/flights", flightsRouter);
app.use("/bookings", bookingsRouter);

// 4. Hamesha sabse aakhir mein
app.use(notFound);
app.use(errorHandler);

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received, shutting down...`);
  // 8 second mein band na ho to zabardasti
  const force = setTimeout(() => process.exit(1), 8000);
  force.unref();

  server.close(async () => {
    await pool.end().catch(() => undefined);
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
