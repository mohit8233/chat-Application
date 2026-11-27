
import crypto from "crypto";
import bcrypt from "bcryptjs";

// Generate 10 unique recovery codes
export const generateBackupCodes = async () => {
  const plainCodes = [];
  const hashedCodes = [];

  for (let i = 0; i < 10; i++) {
    const code = crypto.randomBytes(5).toString("hex").toUpperCase();

    plainCodes.push(`${code.slice(0, 5)}-${code.slice(5)}`);

    const hash = await bcrypt.hash(code, 12);

    hashedCodes.push({
      hash,
      usedAt: null,
    });
  }

  return {
    plainCodes,
    hashedCodes,
  };
};

// Verify a recovery code
export const verifyBackupCode = async (inputCode, backupCodes) => {
  const normalizedCode = String(inputCode)
    .replace(/-/g, "")
    .trim()
    .toUpperCase();

  for (let i = 0; i < backupCodes.length; i++) {
    const backupCode = backupCodes[i];

    if (backupCode.usedAt) continue;

    const isValid = await bcrypt.compare(
      normalizedCode,
      backupCode.hash
    );

    if (isValid) {
      return i;
    }
  }

  return -1;
};
