
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    avatar: {
      public_id: { type: String, default: "" },
      url: { type: String, default: "" },
    },

    bio: {
      type: String,
      default: "",
      maxlength: 150,
    },

    isOnline: {
      type: Boolean,
      default: false,
    },

    lastSeen: {
      type: Date,
      default: null,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    // Two-Factor Authentication
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },

    twoFactorMethods: {
      type: [String],
      enum: ["authenticator", "email"],
      default: [],
    },

    // Encrypted Authenticator Secrets
    authenticatorSecretEncrypted: {
      type: String,
      select: false,
    },

    pendingAuthenticatorSecretEncrypted: {
      type: String,
      select: false,
    },

    // Email OTP
    emailOtpHash: {
      type: String,
      select: false,
    },

    emailOtpExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    emailOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    emailOtpResendAt: {
      type: Date,
      default: null,
      select: false,
    },
    // Forgot Password
resetPasswordToken: {
  type: String,
  default: undefined,
  select: false,
},

resetPasswordExpires: {
  type: Date,
  default: undefined,
  select: false,
},
    // Hashed Backup Recovery Codes
    backupCodes: {
      type: [
        {
          hash: {
            type: String,
            required: true,
          },
          usedAt: {
            type: Date,
            default: null,
          },
        },
      ],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
