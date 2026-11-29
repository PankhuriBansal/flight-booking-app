import { rateLimit } from "express-rate-limit";

// Kai baar test chalana ho to .env mein RATE_LIMIT_DISABLED=true rakh sakti ho
const disabled = () => process.env.RATE_LIMIT_DISABLED === "true";

// Poori API par dheeli limit
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later" },
  skip: disabled,
});

// Login par sakht: sirf FAIL hui koshishein ginti hain
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "Too many login attempts, please try again in 15 minutes",
  },
  skip: disabled,
});

// Signup par medium
export const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "Too many accounts created, please try again later",
  },
  skip: disabled,
});
