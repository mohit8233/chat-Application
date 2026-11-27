
import crypto from "crypto";

// Generate secure 6-digit OTP
export const generateEmailOTP = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

// Hash OTP before saving in database
export const hashEmailOTP = (otp) => {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(String(otp))
    .digest("hex");
};

// Verify OTP hash
export const verifyEmailOTP = (otp, hashedOtp) => {
  const otpHash = hashEmailOTP(otp);

  const storedBuffer = Buffer.from(hashedOtp, "hex");
  const inputBuffer = Buffer.from(otpHash, "hex");

  if (storedBuffer.length !== inputBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(storedBuffer, inputBuffer);
};
