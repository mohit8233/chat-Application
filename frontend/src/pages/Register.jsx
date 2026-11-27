
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MessageCircle,
  User,
  AtSign,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";

import api from "../services/api";

const features = [
  { icon: ShieldCheck, title: "Private & Secure" },
  { icon: Zap, title: "Real-time Chat" },
  { icon: Users, title: "Stay Connected" },
];

export default function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
  });

  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (formData.password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/register", formData);
      navigate("/login", {
        state: { message: "Account created successfully! Please login." },
      });
    } catch (err) {
      setError(
        err.response?.data?.message || "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen min-h-dvh w-full bg-white lg:h-screen lg:min-h-0 lg:overflow-hidden">
      <div className="flex min-h-screen min-h-dvh w-full lg:h-full lg:min-h-0">

        {/* LEFT SIDE */}
        <section className="relative hidden h-full w-1/2 flex-col justify-between overflow-hidden bg-[#eaf7ed] px-7 py-6 lg:flex xl:w-[55%] xl:px-10">

          <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#b8e8c2]/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-20 h-64 w-64 rounded-full bg-[#a5ddb2]/40 blur-3xl" />

          <Link to="/register" className="relative z-10 inline-flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#159447] text-white">
              <MessageCircle size={21} />
            </div>
            <span className="text-xl font-bold text-[#173d27]">
              Chatify<span className="text-[#159447]">.</span>
            </span>
          </Link>

          <div className="relative z-10 mx-auto w-full max-w-lg">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-white/70 px-3 py-1.5 text-xs font-medium text-[#24834a]">
                <span className="h-2 w-2 rounded-full bg-[#22a653]" />
                Join the Chatify community
              </span>

              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#173d27] xl:text-4xl">
                Start your conversations
                <br />
                <span className="text-[#159447]">with Chatify.</span>
              </h1>

              <p className="mt-3 max-w-md text-sm leading-6 text-[#66816e]">
                Create your account and enjoy simple, secure,
                and real-time conversations with your people.
              </p>
            </motion.div>

            {/* CHAT PREVIEW */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mt-5 rounded-2xl border border-white/80 bg-white/80 p-4 shadow-lg shadow-green-900/5"
            >
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d9f3df] text-xs font-bold text-[#188443]">
                  CF
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#234b31]">
                    Chatify Friends
                  </p>
                  <p className="text-xs text-[#6c9b79]">Always connected</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="w-fit rounded-xl rounded-tl-sm bg-[#f0f6f1] px-3 py-2 text-xs text-[#496451]">
                  Welcome to Chatify! 👋
                </div>
                <div className="ml-auto w-fit rounded-xl rounded-tr-sm bg-[#159447] px-3 py-2 text-xs text-white">
                  Happy to be here! 😊
                </div>
              </div>
            </motion.div>

            {/* FEATURES */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {features.map((feature) => {
                const Icon = feature.icon;

                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-white/80 bg-white/65 p-3"
                  >
                    <Icon size={17} className="mb-2 text-[#159447]" />
                    <p className="text-[11px] font-semibold text-[#294c34]">
                      {feature.title}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="relative z-10 text-[11px] text-[#829b89]">
            © 2026 Chatify. Made for better conversations.
          </p>
        </section>

        {/* RIGHT SIDE */}
        <section className="flex w-full items-center justify-center bg-white px-5 py-7 sm:px-8 lg:h-full lg:w-1/2 lg:px-7 lg:py-4 xl:w-[45%] xl:px-12">

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-[390px]"
          >

            {/* MOBILE LOGO */}
            <Link
              to="/register"
              className="mb-5 inline-flex items-center gap-2 lg:hidden"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#159447] text-white">
                <MessageCircle size={20} />
              </div>
              <span className="text-xl font-bold text-[#173d27]">
                Chatify<span className="text-[#159447]">.</span>
              </span>
            </Link>

            <div className="mb-5">
              <span className="text-xs font-semibold tracking-wider text-[#159447]">
                GET STARTED
              </span>

              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#173d27] sm:text-3xl">
                Create your account
              </h2>

              <p className="mt-1.5 text-xs text-[#84958a]">
                Join Chatify and start connecting with people.
              </p>
            </div>

            {error && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">

              {/* NAME */}
              <div>
                <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-[#355440]">
                  Full name
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-[#dce9df] px-3 focus-within:border-[#159447] focus-within:ring-2 focus-within:ring-green-50">
                  <User size={16} className="shrink-0 text-[#8ca494]" />
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    maxLength={50}
                    required
                    className="h-10 w-full bg-transparent text-xs text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />
                </div>
              </div>

              {/* USERNAME */}
              <div>
                <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-[#355440]">
                  Username
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-[#dce9df] px-3 focus-within:border-[#159447] focus-within:ring-2 focus-within:ring-green-50">
                  <AtSign size={16} className="shrink-0 text-[#8ca494]" />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    value={formData.username}
                    onChange={handleChange}
                    placeholder="Choose a username"
                    autoComplete="username"
                    minLength={3}
                    maxLength={30}
                    pattern="[A-Za-z0-9_]{3,30}"
                    required
                    className="h-10 w-full bg-transparent text-xs text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />
                </div>
              </div>

              {/* EMAIL */}
              <div>
                <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#355440]">
                  Email address
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-[#dce9df] px-3 focus-within:border-[#159447] focus-within:ring-2 focus-within:ring-green-50">
                  <Mail size={16} className="shrink-0 text-[#8ca494]" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="h-10 w-full bg-transparent text-xs text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div>
                <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#355440]">
                  Password
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-[#dce9df] px-3 focus-within:border-[#159447] focus-within:ring-2 focus-within:ring-green-50">
                  <Lock size={16} className="shrink-0 text-[#8ca494]" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    className="h-10 w-full bg-transparent text-xs text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-[#8ca494] hover:text-[#159447]"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* CONFIRM PASSWORD */}
              <div>
                <label htmlFor="confirmPassword" className="mb-1.5 block text-xs font-semibold text-[#355440]">
                  Confirm password
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-[#dce9df] px-3 focus-within:border-[#159447] focus-within:ring-2 focus-within:ring-green-50">
                  <Lock size={16} className="shrink-0 text-[#8ca494]" />
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    required
                    className="h-10 w-full bg-transparent text-xs text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="text-[#8ca494] hover:text-[#159447]"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#159447] px-4 text-xs font-semibold text-white shadow-md shadow-green-100 transition hover:bg-[#117b3a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Creating account..." : "Create account"}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-[#84958a]">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-[#159447] hover:text-[#106d34]">
                Sign in
              </Link>
            </p>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#a0afa4]">
              <ShieldCheck size={14} />
              Your data is protected and secure
            </div>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
