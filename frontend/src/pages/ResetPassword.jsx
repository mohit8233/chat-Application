
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle,
  MessageCircle,
} from "lucide-react";

import api from "../services/api";

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      return setError("Password must be at least 8 characters.");
    }

    if (password !== confirmPassword) {
      return setError("Passwords do not match.");
    }

    try {
      setLoading(true);

      const { data } = await api.post(
        `/auth/reset-password/${token}`,
        { password }
      );

      setSuccess(data.message);

      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Password reset failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4faf5] px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-[420px] rounded-2xl border border-[#e5eee6] bg-white p-6 shadow-xl shadow-green-900/5 sm:p-8"
      >
        <Link
          to="/login"
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-green-700"
        >
          <ArrowLeft size={17} />
          Back to Login
        </Link>

        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-100 text-green-700">
          <Lock size={26} />
        </div>

        <h1 className="text-2xl font-bold text-gray-900">
          Create New Password
        </h1>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          Enter your new password below to secure your Chatify account.
        </p>

        {success ? (
          <div className="mt-7 rounded-xl border border-green-200 bg-green-50 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="shrink-0 text-green-600" size={21} />
              <p className="text-sm font-medium text-green-800">
                {success}
              </p>
            </div>
            <p className="mt-2 text-xs text-green-700">
              Redirecting to login...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-700">
                New Password
              </label>

              <div className="flex h-12 items-center gap-3 rounded-xl border border-gray-200 px-4 focus-within:border-green-500 focus-within:ring-2 focus-within:ring-green-100">
                <Lock size={17} className="shrink-0 text-gray-400" />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="h-full w-full bg-transparent text-sm text-gray-800 outline-none"
                  required
                  minLength={8}
                  maxLength={72}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-gray-400 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-700">
                Confirm New Password
              </label>

              <div className="flex h-12 items-center gap-3 rounded-xl border border-gray-200 px-4 focus-within:border-green-500 focus-within:ring-2 focus-within:ring-green-100">
                <Lock size={17} className="shrink-0 text-gray-400" />

                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="h-full w-full bg-transparent text-sm text-gray-800 outline-none"
                  required
                  minLength={8}
                  maxLength={72}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                  className="text-gray-400 hover:text-gray-700"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-green-600 text-sm font-semibold text-white shadow-lg shadow-green-600/20 transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Updating..." : "Reset Password"}
            </button>
          </form>
        )}

        <div className="mt-8 border-t border-gray-100 pt-5 text-center">
          <p className="text-xs text-gray-500">
            Remember your password?{" "}
            <Link
              to="/login"
              className="font-semibold text-green-700 hover:text-green-800"
            >
              Sign in
            </Link>
          </p>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-gray-400">
          <MessageCircle size={14} />
          Chatify · Stay Connected
        </div>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
