
import User from "../models/User.js";
import jwt from "jsonwebtoken";

import {
  generateAuthenticatorSecret,
  generateAuthenticatorQR,
  verifyAuthenticatorCode,
} from "../utils/twoFactor.js";

import {
  encryptSecret,
  decryptSecret,
} from "../utils/encryption.js";

import {
  generateEmailOTP,
  hashEmailOTP,
  verifyEmailOTP as verifyEmailOTPHash,
} from "../utils/otp.js";

import { sendEmail } from "../utils/sendEmail.js";
import {
  generateBackupCodes,
  verifyBackupCode,
} from "../utils/backupCodes.js";
// ==========================================
// JWT AND COOKIE HELPERS
// ==========================================

const generateAccessToken = (userId) => {
  return jwt.sign(
    {
      id: userId,
      type: "access",
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const safeUser = (user) => ({
  _id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  avatar: user.avatar,
  bio: user.bio,
  isVerified: user.isVerified,
});

// ==========================================
// 2FA CHALLENGE TOKEN VALIDATION
// ==========================================

const getChallengeUser = async (req, res, requiredMethod) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "2FA challenge token is required",
      });
      return null;
    }

    const challengeToken = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      challengeToken,
      process.env.JWT_SECRET
    );

    if (decoded.type !== "2fa-challenge") {
      res.status(401).json({
        success: false,
        message: "Invalid 2FA challenge token",
      });
      return null;
    }

    const user = await User.findById(decoded.id);

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return null;
    }

    if (!user.twoFactorEnabled) {
      res.status(400).json({
        success: false,
        message: "Two-factor authentication is not enabled",
      });
      return null;
    }

    if (
  requiredMethod &&
  !user.twoFactorMethods?.includes(requiredMethod)
) { 
      res.status(400).json({
        success: false,
        message: "This 2FA method is not enabled for your account",
      });
      return null;
    }

    return user;
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired 2FA challenge token",
    });
    return null;
  }
};

// ==========================================
// COMPLETE LOGIN AFTER 2FA
// ==========================================

const completeTwoFactorLogin = (res, user) => {
  const token = generateAccessToken(user._id);

  res.cookie("token", token, cookieOptions);

  return res.status(200).json({
    success: true,
    message: "Login successful",
    token,
    user: safeUser(user),
  });
};

// ==========================================
// GOOGLE AUTHENTICATOR SETUP
// ==========================================

export const setupAuthenticator = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.twoFactorMethods.includes("authenticator")) {
      return res.status(400).json({
        success: false,
        message: "Authenticator is already enabled",
      });
    }

    const secret = generateAuthenticatorSecret(user);

    const qrCode = await generateAuthenticatorQR(
      secret.otpauth_url
    );

    user.pendingAuthenticatorSecretEncrypted = encryptSecret(
      secret.base32
    );

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Scan this QR code using Google Authenticator",
      qrCode,
      manualEntryKey: secret.base32,
    });
  } catch (error) {
    console.error("Authenticator Setup Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to setup authenticator",
    });
  }
};

// ==========================================
// VERIFY AUTHENTICATOR SETUP
// ==========================================

export const verifyAuthenticatorSetup = async (req, res) => {
  try {
    const { code } = req.body;

    if (!/^\d{6}$/.test(String(code || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit code",
      });
    }

    const user = await User.findById(req.user._id).select(
      "+pendingAuthenticatorSecretEncrypted"
    );

    if (!user || !user.pendingAuthenticatorSecretEncrypted) {
      return res.status(400).json({
        success: false,
        message: "Please setup authenticator first",
      });
    }

    const secret = decryptSecret(
      user.pendingAuthenticatorSecretEncrypted
    );

    const isValid = verifyAuthenticatorCode(secret, code);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid authenticator code",
      });
    }

    user.authenticatorSecretEncrypted = encryptSecret(secret);
    user.pendingAuthenticatorSecretEncrypted = undefined;

    user.twoFactorMethods = [
      ...new Set([
        ...(user.twoFactorMethods || []),
        "authenticator",
      ]),
    ];

    user.twoFactorEnabled = true;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Google Authenticator enabled successfully",
    });
  } catch (error) {
    console.error("Authenticator Verification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Authenticator verification failed",
    });
  }
};

// ==========================================
// SEND EMAIL OTP FOR 2FA SETUP
// ==========================================

export const setupEmailOTP = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.twoFactorMethods.includes("email")) {
      return res.status(400).json({
        success: false,
        message: "Email OTP is already enabled",
      });
    }

    const currentTime = Date.now();

    if (
      user.emailOtpResendAt &&
      currentTime < new Date(user.emailOtpResendAt).getTime()
    ) {
      const remainingSeconds = Math.ceil(
        (new Date(user.emailOtpResendAt).getTime() - currentTime) / 1000
      );

      return res.status(429).json({
        success: false,
        message: `Please wait ${remainingSeconds} seconds before requesting another OTP`,
      });
    }

    const otp = generateEmailOTP();

    user.emailOtpHash = hashEmailOTP(otp);
    user.emailOtpExpiresAt = new Date(currentTime + 5 * 60 * 1000);
    user.emailOtpAttempts = 0;
    user.emailOtpResendAt = new Date(currentTime + 60 * 1000);

    await user.save();

    try {
      await sendEmail({
        to: user.email,
        subject: "Chatify - Email Verification Code",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 25px; border: 1px solid #ddd; border-radius: 12px;">
            <h2 style="color: #7c3aed;">Chatify Security</h2>
            <p>Your Email OTP verification code is:</p>
            <h1 style="letter-spacing: 8px; color: #7c3aed;">${otp}</h1>
            <p>This code expires in <strong>5 minutes</strong>.</p>
            <p>If you did not request this code, please ignore this email.</p>
          </div>
        `,
      });
    } catch (emailError) {
      user.emailOtpHash = undefined;
      user.emailOtpExpiresAt = null;
      user.emailOtpAttempts = 0;
      user.emailOtpResendAt = null;

      await user.save();

      throw emailError;
    }

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully to your registered email",
      expiresIn: 300,
    });
  } catch (error) {
    console.error("Email OTP Setup Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send email OTP",
    });
  }
};

// ==========================================
// VERIFY EMAIL OTP AND ENABLE EMAIL 2FA
// ==========================================

export const verifyEmailOTPSetup = async (req, res) => {
  try {
    const { code } = req.body;

    if (!/^\d{6}$/.test(String(code || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit OTP",
      });
    }

    const user = await User.findById(req.user._id).select(
      "+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpResendAt"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.twoFactorMethods.includes("email")) {
      return res.status(400).json({
        success: false,
        message: "Email OTP is already enabled",
      });
    }

    if (!user.emailOtpHash || !user.emailOtpExpiresAt) {
      return res.status(400).json({
        success: false,
        message: "Please request an OTP first",
      });
    }

    if (Date.now() > new Date(user.emailOtpExpiresAt).getTime()) {
      user.emailOtpHash = undefined;
      user.emailOtpExpiresAt = null;
      user.emailOtpAttempts = 0;

      await user.save();

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new OTP",
      });
    }

    if (user.emailOtpAttempts >= 5) {
      user.emailOtpHash = undefined;
      user.emailOtpExpiresAt = null;

      await user.save();

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Request a new OTP",
      });
    }

    const isValid = verifyEmailOTPHash(
      code,
      user.emailOtpHash
    );

    if (!isValid) {
      user.emailOtpAttempts += 1;

      const remainingAttempts = Math.max(
        0,
        5 - user.emailOtpAttempts
      );

      if (user.emailOtpAttempts >= 5) {
        user.emailOtpHash = undefined;
        user.emailOtpExpiresAt = null;
      }

      await user.save();

      return res.status(400).json({
        success: false,
        message: "Invalid email OTP",
        remainingAttempts,
      });
    }

    user.emailOtpHash = undefined;
    user.emailOtpExpiresAt = null;
    user.emailOtpAttempts = 0;
    user.emailOtpResendAt = null;

    user.twoFactorMethods = [
      ...new Set([
        ...(user.twoFactorMethods || []),
        "email",
      ]),
    ];

    user.twoFactorEnabled = true;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email OTP two-factor authentication enabled successfully",
      enabledMethods: user.twoFactorMethods,
    });
  } catch (error) {
    console.error("Email OTP Setup Verification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Email OTP verification failed",
    });
  }
};

// ==========================================
// GOOGLE AUTHENTICATOR LOGIN VERIFICATION
// ==========================================

export const verifyAuthenticatorLogin = async (req, res) => {
  try {
    const { code } = req.body;

    if (!/^\d{6}$/.test(String(code || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit code",
      });
    }

    const user = await getChallengeUser(
      req,
      res,
      "authenticator"
    );

    if (!user) return;

    const userWithSecret = await User.findById(user._id).select(
      "+authenticatorSecretEncrypted"
    );

    if (!userWithSecret?.authenticatorSecretEncrypted) {
      return res.status(400).json({
        success: false,
        message: "Authenticator is not configured correctly",
      });
    }

    const secret = decryptSecret(
      userWithSecret.authenticatorSecretEncrypted
    );

    const isValid = verifyAuthenticatorCode(secret, code);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid authenticator code",
      });
    }

    return completeTwoFactorLogin(res, user);
  } catch (error) {
    console.error("Authenticator Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Authenticator login verification failed",
    });
  }
};

// ==========================================
// SEND EMAIL OTP FOR LOGIN
// ==========================================

export const sendLoginEmailOTP = async (req, res) => {
  try {
    const user = await getChallengeUser(
      req,
      res,
      "email"
    );

    if (!user) return;

    const userWithOTP = await User.findById(user._id).select(
      "+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpResendAt"
    );

    const currentTime = Date.now();

    if (
      userWithOTP.emailOtpResendAt &&
      currentTime < new Date(userWithOTP.emailOtpResendAt).getTime()
    ) {
      const remainingSeconds = Math.ceil(
        (new Date(userWithOTP.emailOtpResendAt).getTime() - currentTime) / 1000
      );

      return res.status(429).json({
        success: false,
        message: `Please wait ${remainingSeconds} seconds before requesting another OTP`,
      });
    }

    const otp = generateEmailOTP();

    userWithOTP.emailOtpHash = hashEmailOTP(otp);
    userWithOTP.emailOtpExpiresAt = new Date(
      currentTime + 5 * 60 * 1000
    );
    userWithOTP.emailOtpAttempts = 0;
    userWithOTP.emailOtpResendAt = new Date(
      currentTime + 60 * 1000
    );

    await userWithOTP.save();

    try {
      await sendEmail({
        to: user.email,
        subject: "Chatify - Login Verification Code",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 25px; border: 1px solid #ddd; border-radius: 12px;">
            <h2 style="color: #7c3aed;">Chatify Security</h2>
            <p>Use this OTP to complete your login:</p>
            <h1 style="letter-spacing: 8px; color: #7c3aed;">${otp}</h1>
            <p>This code expires in <strong>5 minutes</strong>.</p>
            <p>If you did not attempt to login, secure your account.</p>
          </div>
        `,
      });
    } catch (emailError) {
      userWithOTP.emailOtpHash = undefined;
      userWithOTP.emailOtpExpiresAt = null;
      userWithOTP.emailOtpAttempts = 0;
      userWithOTP.emailOtpResendAt = null;

      await userWithOTP.save();

      throw emailError;
    }

    return res.status(200).json({
      success: true,
      message: "Login OTP sent successfully",
      expiresIn: 300,
    });
  } catch (error) {
    console.error("Login Email OTP Send Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send login OTP",
    });
  }
};

// ==========================================
// VERIFY EMAIL OTP FOR LOGIN
// ==========================================

export const verifyLoginEmailOTP = async (req, res) => {
  try {
    const { code } = req.body;

    if (!/^\d{6}$/.test(String(code || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit OTP",
      });
    }

    const user = await getChallengeUser(
      req,
      res,
      "email"
    );

    if (!user) return;

    const userWithOTP = await User.findById(user._id).select(
      "+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpResendAt"
    );

    if (
      !userWithOTP.emailOtpHash ||
      !userWithOTP.emailOtpExpiresAt
    ) {
      return res.status(400).json({
        success: false,
        message: "Please request a login OTP first",
      });
    }

    if (
      Date.now() > new Date(userWithOTP.emailOtpExpiresAt).getTime()
    ) {
      userWithOTP.emailOtpHash = undefined;
      userWithOTP.emailOtpExpiresAt = null;
      userWithOTP.emailOtpAttempts = 0;

      await userWithOTP.save();

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one",
      });
    }

    if (userWithOTP.emailOtpAttempts >= 5) {
      userWithOTP.emailOtpHash = undefined;
      userWithOTP.emailOtpExpiresAt = null;

      await userWithOTP.save();

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Request a new OTP",
      });
    }

    const isValid = verifyEmailOTPHash(
      code,
      userWithOTP.emailOtpHash
    );

    if (!isValid) {
      userWithOTP.emailOtpAttempts += 1;

      const remainingAttempts = Math.max(
        0,
        5 - userWithOTP.emailOtpAttempts
      );

      if (userWithOTP.emailOtpAttempts >= 5) {
        userWithOTP.emailOtpHash = undefined;
        userWithOTP.emailOtpExpiresAt = null;
      }

      await userWithOTP.save();

      return res.status(400).json({
        success: false,
        message: "Invalid email OTP",
        remainingAttempts,
      });
    }

    userWithOTP.emailOtpHash = undefined;
    userWithOTP.emailOtpExpiresAt = null;
    userWithOTP.emailOtpAttempts = 0;
    userWithOTP.emailOtpResendAt = null;

    await userWithOTP.save();

    return completeTwoFactorLogin(res, user);
  } catch (error) {
    console.error("Login Email OTP Verification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Email OTP login verification failed",
    });
  }
};

// ==========================================
// GENERATE BACKUP RECOVERY CODES
// ==========================================

export const generateUserBackupCodes = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "+backupCodes"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.twoFactorEnabled) {
      return res.status(400).json({
        success: false,
        message: "Enable two-factor authentication first",
      });
    }

    const { plainCodes, hashedCodes } =
      await generateBackupCodes();

    user.backupCodes = hashedCodes;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Backup codes generated successfully. Save them safely.",
      backupCodes: plainCodes,
      totalCodes: plainCodes.length,
    });
  } catch (error) {
    console.error("Backup Code Generation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate backup codes",
    });
  }
};


// ==========================================
// BACKUP CODE LOGIN VERIFICATION
// ==========================================

export const verifyBackupCodeLogin = async (req, res) => {
  try {
    const { code } = req.body;

    if (
      typeof code !== "string" ||
      !/^[a-fA-F0-9]{5}-?[a-fA-F0-9]{5}$/.test(code.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid backup code",
      });
    }

    const user = await getChallengeUser(req, res, null);

    if (!user) return;

    const userWithCodes = await User.findById(user._id).select(
      "+backupCodes"
    );

    if (!userWithCodes || !userWithCodes.backupCodes?.length) {
      return res.status(400).json({
        success: false,
        message: "No backup codes available",
      });
    }

    const codeIndex = await verifyBackupCode(
      code,
      userWithCodes.backupCodes
    );

    if (codeIndex === -1) {
      return res.status(400).json({
        success: false,
        message: "Invalid or already used backup code",
      });
    }

    // Atomic update prevents the same code being used twice
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        [`backupCodes.${codeIndex}.usedAt`]: null,
      },
      {
        $set: {
          [`backupCodes.${codeIndex}.usedAt`]: new Date(),
        },
      },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: "This backup code has already been used",
      });
    }

    return completeTwoFactorLogin(res, updatedUser);
  } catch (error) {
    console.error("Backup Code Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Backup code verification failed",
    });
  }
};