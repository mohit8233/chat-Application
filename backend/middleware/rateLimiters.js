
import { rateLimit } from "express-rate-limit";

const createLimiter = (windowMs, limit, message) => {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message,
    },
  });
};

// General API: 300 requests per 15 minutes
export const apiLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  "Too many API requests. Please try again later."
);

// Login: 5 attempts per 15 minutes
export const loginLimiter = createLimiter(
  15 * 60 * 1000,
  5,
  "Too many login attempts. Try again after 15 minutes."
);

// Register: 5 attempts per hour
export const registerLimiter = createLimiter(
  60 * 60 * 1000,
  5,
  "Too many registration attempts. Try again later."
);

// OTP verification: 5 attempts per 10 minutes
export const otpLimiter = createLimiter(
  10 * 60 * 1000,
  5,
  "Too many OTP attempts. Please try again later."
);

// Resend OTP: 3 attempts per 15 minutes
export const resendOtpLimiter = createLimiter(
  15 * 60 * 1000,
  3,
  "Too many OTP requests. Please try again later."
);

// Forgot password: 3 attempts per hour
export const forgotPasswordLimiter = createLimiter(
  60 * 60 * 1000,
  3,
  "Too many password reset requests."
);

// Messages: 60 requests per minute
export const messageLimiter = createLimiter(
  60 * 1000,
  60,
  "You are sending messages too quickly."
);

// User search: 30 requests per minute
export const searchLimiter = createLimiter(
  60 * 1000,
  30,
  "Too many search requests."
);

// Uploads: 10 requests per 10 minutes
export const uploadLimiter = createLimiter(
  10 * 60 * 1000,
  10,
  "Upload limit reached. Try again later."
);
