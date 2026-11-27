
import speakeasy from "speakeasy";
import QRCode from "qrcode";

// Generate Google Authenticator secret
export const generateAuthenticatorSecret = (user) => {
  return speakeasy.generateSecret({
    name: `Chatify (${user.email})`,
    issuer: "Chatify",
    length: 20,
  });
};

// Generate QR code
export const generateAuthenticatorQR = async (otpauthUrl) => {
  return await QRCode.toDataURL(otpauthUrl);
};

// Verify authenticator OTP
export const verifyAuthenticatorCode = (secret, token) => {
  return speakeasy.totp.verify({
    secret,
    encoding: "base32",
    token,
    window: 1,
  });
};
