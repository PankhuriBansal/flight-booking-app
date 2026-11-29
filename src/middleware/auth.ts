import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import { pool } from "../db.js";
import { JWT_SECRET } from "../config.js";
import { HttpError } from "../errors.js";
import type { AuthUser } from "../types.js";
import { asyncHandler } from "./asyncHandler.js";

// Token check karta hai, user ko DB se laata hai, req.user mein rakhta hai
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new HttpError(401, "Authenticatoin required");
  }

  const token = header.slice("Bearer".length).trim();

  let payload: JwtPayload;
  try {
    // algorithm pinned: sirf HS256 chalega
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded === "string") {
      throw new HttpError(401, "Invalid token");
    }
    payload = decoded;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err instanceof jwt.TokenExpiredError) {
      throw new HttpError(401, "Token expired");
    }
    throw new HttpError(401, "Invalid token");
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new HttpError(401, "Invalid token");
  }

  // User abhi bhi exist karta hai? (delete hua ho to token bekaar)
  const result = await pool.query<AuthUser>(
    "SELECT id, name, email, is_admin FROM users WHERE id = $1 ",
    [userId],
  );
  if (result.rows.length === 0) {
    throw new HttpError(401, "Invalid token");
  }
  req.user = result.rows[0];
  next();
});

// Route ke andar logged-in user nikaalne ka safe tareeka (non-null ! ki zaroorat nahi)
export function authUser(req: Request): AuthUser {
  if (!req.user) {
    throw new HttpError(401, "Authentication required");
  }
  return req.user;
}

export function requireSelf(req: Request, id: number): void {
  if (authUser(req).id !== id) {
    throw new HttpError(403, "Forbidden");
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!authUser(req).is_admin) {
    throw new HttpError(403, "Admin access required");
  }
  next();
}
