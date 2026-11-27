import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, ArrowLeft, Send, CheckCircle, MessageCircle } from "lucide-react";
import api from "../services/api";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    try {
      setLoading(true);

      const { data } = await api.post("/auth/forgot-password", {
        email: email.trim(),
      });

      setMessage(data.message);
    } catch (err) {
      setError(
        err.response?.data?.message || "Something went wrong. Please try again."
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
        <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-green-700">
          <ArrowLeft size={17} />
          Back to Login
        </Link>

        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-100 text-green-700">
          <Mail size={27} />
        </div>

        <h1 className="text-2xl font-bold text-gray-900">
          Forgot Password?
        </h1>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          Don't worry! Enter your registered email address and we'll send you
          a password reset link.
        </p>

        {message ? (
          <div className="mt-7 rounded-xl border border-green-200 bg-green-50 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="mt-0.5 shrink-0 text-green-600" size={21} />
              <div>
                <p className="text-sm font-semibold text-green-800">
                  Check your email
                </p>
                <p className="mt-1 text-xs leading-5 text-green-700">
                  {message}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-700">
                Email Address
              </label>

              <div className="flex h-12 items-center gap-3 rounded-xl border border-gray-200 px-4 transition focus-within:border-green-500 focus-within:ring-2 focus-within:ring-green-100">
                <Mail size={18} className="shrink-0 text-gray-400" />

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="h-full w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
                  required
                />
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
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-600 text-sm font-semibold text-white shadow-lg shadow-green-600/20 transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                "Sending..."
              ) : (
                <>
                  Send Reset Link
                  <Send size={17} />
                </>
              )}
            </button>
          </form>
        )}

        {message && (
          <button
            onClick={() => {
              setMessage("");
              setEmail("");
            }}
            className="mt-5 w-full text-sm font-semibold text-green-700 hover:text-green-800"
          >
            Try another email
          </button>
        )}

        <div className="mt-8 border-t border-gray-100 pt-5 text-center">
          <p className="text-xs text-gray-500">
            Remember your password?{" "}
            <Link to="/login" className="font-semibold text-green-700 hover:text-green-800">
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

export default ForgotPassword;