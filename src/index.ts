import express from "express";
import type { Request, Response, NextFunction } from "express";

import usersRouter from "./routes/users.js";
import flightsRouter from "./routes/flights.js";
import bookingsRouter from "./routes/bookings.js";

import { notFound, errorHandler } from "./middleware/errorHandler.js";

import authRouter from "./routes/auth.js";

import helmet from "helmet";
import cors from "cors";
import { CORS_ORIGIN } from "./config.js";
import { apiLimiter } from "./middleware/rateLimit.js";

const app = express();
app.use(helmet());
app.use(
  cors({
    origin: CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  }),
);

app.use(express.json({ limit: "10kb" }));

const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

app.get("/hello", (req: Request, res: Response) => {
  res.json({ message: "Hello from flight booking api" });
});

app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/flights", flightsRouter);
app.use("/bookings", bookingsRouter);

app.use(notFound);
app.use(errorHandler);

app.use(apiLimiter);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
