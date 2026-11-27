
import crypto from "crypto";

const getEncryptionKey = () => {
  const key = process.env.TWO_FACTOR_ENCRYPTION_KEY;

  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error(
      "TWO_FACTOR_ENCRYPTION_KEY must be a valid 64-character hex key"
    );
  }

  return Buffer.from(key, "hex");
};

// Encrypt secret using AES-256-GCM
export const encryptSecret = (plainText) => {
  if (!plainText) {
    throw new Error("Secret is required for encryption");
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    key,
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  // Format: IV:AUTH_TAG:ENCRYPTED_DATA
  return [
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
};

// Decrypt secret
export const decryptSecret = (encryptedText) => {
  if (!encryptedText) {
    throw new Error("Encrypted secret is required");
  }

  const parts = encryptedText.split(":");

  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format");
  }

  const [ivHex, authTagHex, encryptedHex] = parts;

  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const encrypted = Buffer.from(encryptedHex, "hex");

  if (
    iv.length !== 12 ||
    authTag.length !== 16 ||
    encrypted.length === 0
  ) {
    throw new Error("Invalid encrypted secret data");
  }

  const key = getEncryptionKey();

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    iv
  );

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
};
