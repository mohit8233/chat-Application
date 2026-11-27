
import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  createConversation,
  getMyConversations,
  getConversationById,
  createGroupConversation,
  updateGroupName,
  addGroupMember,
  removeGroupMember,
  getUnreadCounts,
  deleteChat,
} from "../controllers/conversationController.js";

const router = express.Router();

// Create or get one-to-one conversation
router.post("/", protect, createConversation);

// Get all my conversations
router.get("/", protect, getMyConversations);

// Get single conversation
router.get("/:conversationId", protect, getConversationById);

// CREATE GROUP
router.post("/group", protect, createGroupConversation);
router.put("/:conversationId/group-name", protect, updateGroupName);
router.put("/:conversationId/add-member", protect, addGroupMember);
router.put("/:conversationId/remove-member", protect, removeGroupMember);
router.get("/unread-counts", protect, getUnreadCounts);
router.delete("/:conversationId", protect, deleteChat);
export default router;
