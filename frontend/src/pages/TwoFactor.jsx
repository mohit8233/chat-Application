
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Mail,
  Smartphone,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  MessageCircle,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const TwoFactor = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();

  const challengeToken = location.state?.challengeToken;
  const methods = location.state?.methods || [];

  const [method, setMethod] = useState(
    methods.includes("authenticator")
      ? "authenticator"
      : methods.includes("email")
      ? "email"
      : "backup"
  );

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  if (!challengeToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4faf5] p-5">
        <div className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-lg">
          <ShieldCheck className="mx-auto text-red-500" size={42} />
          <h2 className="mt-4 text-xl font-bold text-gray-900">
            Invalid Verification Session
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Please login again to continue.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-block rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white"
          >
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  const verifyCode = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!code.trim()) {
      setError("Please enter your verification code.");
      return;
    }

    if (
      (method === "authenticator" || method === "email") &&
      !/^\d{6}$/.test(code.trim())
    ) {
      setError("Please enter a valid 6-digit code.");
      return;
    }

    try {
      setLoading(true);

      const endpoints = {
        authenticator: "/2fa/login/authenticator/verify",
        email: "/2fa/login/email/verify",
        backup: "/2fa/login/backup-code/verify",
      };

      const { data } = await api.post(
        endpoints[method],
        { code: code.trim() },
        {
          headers: {
            Authorization: `Bearer ${challengeToken}`,
          },
        }
      );

      login(data.user, data.token);
      navigate("/chat", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const sendEmailOTP = async () => {
    setError("");
    setMessage("");

    try {
      setSending(true);

      const { data } = await api.post(
        "/2fa/login/email/send",
        {},
        {
          headers: {
            Authorization: `Bearer ${challengeToken}`,
          },
        }
      );

      setSent(true);
      setMessage(data.message || "OTP sent successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to send OTP."
      );
    } finally {
      setSending(false);
    }
  };

  const changeMethod = (nextMethod) => {
    setMethod(nextMethod);
    setCode("");
    setError("");
    setMessage("");
    setSent(false);
  };

  const options = [
    ...(methods.includes("authenticator")
      ? [
          {
            id: "authenticator",
            label: "Authenticator",
            description: "Use Google Authenticator",
            icon: Smartphone,
          },
        ]
      : []),
    ...(methods.includes("email")
      ? [
          {
            id: "email",
            label: "Email OTP",
            description: "Get a code in your email",
            icon: Mail,
          },
        ]
      : []),
    {
      id: "backup",
      label: "Backup Code",
      description: "Use a recovery code",
      icon: KeyRound,
    },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4faf5] px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-[440px] rounded-2xl border border-[#e5eee6] bg-white p-6 shadow-xl shadow-green-900/5 sm:p-8"
      >
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-green-700"
        >
          <ArrowLeft size={17} />
          Back to Login
        </Link>

        <div className="mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-100 text-green-700">
          <ShieldCheck size={28} />
        </div>

        <h1 className="mt-5 text-2xl font-bold text-gray-900">
          Two-Factor Verification
        </h1>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          Your account is protected. Choose a verification method to
          complete your login.
        </p>

        <div className="mt-7 space-y-3">
          <p className="text-xs font-semibold text-gray-700">
            Select verification method
          </p>

          {options.map((option) => {
            const Icon = option.icon;
            const active = method === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => changeMethod(option.id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-green-500 bg-green-50"
                    : "border-gray-200 hover:border-green-300"
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  <Icon size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-800">
                    {option.label}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {option.description}
                  </p>
                </div>

                {active && (
                  <div className="h-3 w-3 rounded-full bg-green-600" />
                )}
              </button>
            );
          })}
        </div>

        {method === "email" && (
          <div className="mt-6">
            <button
              type="button"
              onClick={sendEmailOTP}
              disabled={sending}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 text-sm font-semibold text-green-700 transition hover:bg-green-100 disabled:opacity-60"
            >
              <RefreshCw size={16} />
              {sending ? "Sending OTP..." : sent ? "Resend OTP" : "Send Email OTP"}
            </button>
          </div>
        )}

        <form onSubmit={verifyCode} className="mt-6 space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-gray-700">
              {method === "backup"
                ? "Backup Recovery Code"
                : "Verification Code"}
            </label>

            <input
              type="text"
              value={code}
              onChange={(e) =>
                setCode(
                  method === "backup"
                    ? e.target.value
                    : e.target.value.replace(/\D/g, "").slice(0, 6)
                )
              }
              placeholder={
                method === "backup"
                  ? "XXXXX-XXXXX"
                  : "Enter 6-digit code"
              }
              maxLength={method === "backup" ? 11 : 6}
              autoComplete="one-time-code"
              className="h-12 w-full rounded-xl border border-gray-200 px-4 text-center text-lg font-semibold tracking-[0.25em] text-gray-800 outline-none transition placeholder:text-xs placeholder:font-normal placeholder:tracking-normal focus:border-green-500 focus:ring-2 focus:ring-green-100"
              required
            />
          </div>

          {message && (
            <p className="rounded-lg bg-green-50 px-3 py-2 text-xs text-green-700">
              {message}
            </p>
          )}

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
            {loading ? "Verifying..." : "Verify & Continue"}
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>

        <div className="mt-7 border-t border-gray-100 pt-5 text-center">
          <p className="text-xs text-gray-500">
            Having trouble?{" "}
            <Link
              to="/login"
              className="font-semibold text-green-700 hover:text-green-800"
            >
              Login again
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

export default TwoFactor;
