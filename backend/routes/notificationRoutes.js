import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadNotificationCount,
} from "../controllers/notificationController.js";

const router = express.Router();

router.get("/", protect, getMyNotifications);
router.put("/read-all", protect, markAllNotificationsRead);
router.put("/:notificationId/read", protect, markNotificationRead);
router.get("/unread-count", protect, getUnreadNotificationCount);
export default router;