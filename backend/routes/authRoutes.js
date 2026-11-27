import express from "express";

import {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

import {
  loginLimiter,
  registerLimiter,
} from "../middleware/rateLimiters.js";

const router = express.Router();

router.post("/register", registerLimiter, registerUser);

router.post("/login", loginLimiter, loginUser);

router.post("/forgot-password", forgotPassword);

router.post("/reset-password/:token", resetPassword);

router.post("/logout", protect, logoutUser);

router.get("/me", protect, getMe);

export default router;