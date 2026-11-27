
import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import {
  messageLimiter,
  searchLimiter,
} from "../middleware/rateLimiters.js";

import {
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  deleteMessageForMe,
  toggleMessageReaction,
  uploadMessageMedia,
  searchMessages,
} from "../controllers/messageController.js";

import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Send message
router.post("/", protect, messageLimiter, sendMessage);

// Get messages
router.get("/:conversationId", protect, getMessages);

// Edit message
router.put("/:messageId", protect, messageLimiter, editMessage);

// Delete for me
router.delete(
  "/:messageId/for-me",
  protect,
  messageLimiter,
  deleteMessageForMe
);

// Delete for everyone
router.delete("/:messageId", protect, deleteMessage);

// Message reaction
router.put(
  "/:messageId/reaction",
  protect,
  messageLimiter,
  toggleMessageReaction
);

// Search messages
router.get(
  "/search/:conversationId",
  protect,
  searchLimiter,
  searchMessages
);

// Upload image / voice
router.post(
  "/upload",
  protect,
  messageLimiter,
  upload.single("media"),
  uploadMessageMedia
);

export default router;
