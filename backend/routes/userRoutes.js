
import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

import {
  getMyProfile,
  updateMyProfile,
  updateAvatar,
  searchUsers,
} from "../controllers/userController.js";

const router = express.Router();

// Search registered users
router.get("/search", protect, searchUsers);

// Logged-in user's profile
router.get("/me", protect, getMyProfile);

// Update profile
router.put("/me", protect, updateMyProfile);

// Update avatar
router.put(
  "/avatar",
  protect,
  upload.single("avatar"),
  updateAvatar
);

export default router;
