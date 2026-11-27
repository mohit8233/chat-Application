
import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  setupAuthenticator,
  verifyAuthenticatorSetup,
  setupEmailOTP,
  verifyEmailOTPSetup,
  verifyAuthenticatorLogin,
  sendLoginEmailOTP,
  verifyLoginEmailOTP,
  generateUserBackupCodes,
  verifyBackupCodeLogin,
} from "../controllers/twoFactorController.js";

import {
  otpLimiter,
  resendOtpLimiter,
} from "../middleware/rateLimiters.js";

const router = express.Router();

// ==========================================
// AUTHENTICATOR SETUP ROUTES
// ==========================================

router.post(
  "/authenticator/setup",
  protect,
  setupAuthenticator
);

router.post(
  "/authenticator/verify",
  protect,
  otpLimiter,
  verifyAuthenticatorSetup
);

// ==========================================
// EMAIL OTP SETUP ROUTES
// ==========================================

router.post(
  "/email/setup",
  protect,
  resendOtpLimiter,
  setupEmailOTP
);

router.post(
  "/email/verify",
  protect,
  otpLimiter,
  verifyEmailOTPSetup
);

// ==========================================
// 2FA LOGIN ROUTES
// ==========================================

router.post(
  "/login/authenticator/verify",
  otpLimiter,
  verifyAuthenticatorLogin
);

router.post(
  "/login/email/send",
  resendOtpLimiter,
  sendLoginEmailOTP
);

router.post(
  "/login/email/verify",
  otpLimiter,
  verifyLoginEmailOTP
);

// ==========================================
// BACKUP RECOVERY CODE ROUTES
// ==========================================

// Generate backup codes (authenticated user)
router.post(
  "/backup-codes/generate",
  protect,
  generateUserBackupCodes
);

// Login using backup recovery code
router.post(
  "/login/backup-code/verify",
  otpLimiter,
  verifyBackupCodeLogin
);

export default router;
