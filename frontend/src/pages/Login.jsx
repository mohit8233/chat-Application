
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MessageCircle,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Zap,
  Users,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    icon: ShieldCheck,
    title: "Private & Secure",
    description: "Your conversations stay protected.",
  },
  {
    icon: Zap,
    title: "Real-time Messaging",
    description: "Stay connected without delays.",
  },
  {
    icon: Users,
    title: "Connect Together",
    description: "Chat with friends and teams.",
  },
];

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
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
    setLoading(true);

    try {
      const { data } = await api.post("/auth/login", formData);

      if (data.twoFactorRequired) {
        navigate("/two-factor", {
          state: {
            challengeToken: data.challengeToken,
            methods: data.methods,
          },
        });
        return;
      }

      login(data.user, data.token);
      navigate("/chat");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please check your details."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="w-full min-h-screen min-h-dvh bg-white lg:h-screen lg:min-h-0 lg:overflow-hidden">
      <div className="flex min-h-screen min-h-dvh w-full lg:h-full lg:min-h-0">

        
       
{/* LEFT BRAND SECTION */}
<section className="relative hidden h-screen w-1/2 flex-col justify-between overflow-hidden bg-[#eaf7ed] px-8 py-7 lg:flex xl:w-[55%] xl:px-12 xl:py-8">

  <div className="pointer-events-none absolute -left-28 -top-28 h-72 w-72 rounded-full bg-[#b8e8c2]/40 blur-3xl" />
  <div className="pointer-events-none absolute -bottom-28 -right-20 h-72 w-72 rounded-full bg-[#a5ddb2]/40 blur-3xl" />

  {/* LOGO */}
  <div className="relative z-10">
    <Link to="/login" className="inline-flex items-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#159447] text-white shadow-lg shadow-green-200">
        <MessageCircle size={23} />
      </div>
      <span className="text-2xl font-bold tracking-tight text-[#173d27]">
        Chatify<span className="text-[#159447]">.</span>
      </span>
    </Link>
  </div>

  {/* MAIN CONTENT */}
  <div className="relative z-10 mx-auto w-full max-w-xl">

    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <span className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-white/70 px-4 py-2 text-xs font-medium text-[#24834a]">
        <span className="h-2 w-2 rounded-full bg-[#22a653]" />
        Your conversations, connected
      </span>

      <h1 className="mt-5 text-4xl font-bold leading-[1.13] tracking-tight text-[#173d27] xl:text-[46px]">
        Conversations
        <br />
        that bring
        <br />
        <span className="text-[#159447]">people closer.</span>
      </h1>

      <p className="mt-4 max-w-md text-sm leading-6 text-[#66816e]">
        A simple and secure place to connect, share moments, and
        stay in touch with the people who matter.
      </p>
    </motion.div>

    {/* CHAT PREVIEW */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.5 }}
      className="mt-6 rounded-3xl border border-white/80 bg-white/80 p-4 shadow-xl shadow-green-900/5 backdrop-blur-xl"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d9f3df] text-sm font-bold text-[#188443]">
            AK
          </div>
          <div>
            <p className="text-sm font-semibold text-[#234b31]">
              Alex Kumar
            </p>
            <p className="text-xs text-[#6c9b79]">Online now</p>
          </div>
        </div>
        <span className="h-2.5 w-2.5 rounded-full bg-[#22b45b]" />
      </div>

      <div className="space-y-2.5">
        <div className="w-fit rounded-2xl rounded-tl-sm bg-[#f0f6f1] px-4 py-2.5 text-xs text-[#496451]">
          Hey! How's your day going?
        </div>

        <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm bg-[#159447] px-4 py-2.5 text-xs text-white">
          Going great! Just working on something new.
        </div>

        <div className="w-fit rounded-2xl rounded-tl-sm bg-[#f0f6f1] px-4 py-2.5 text-xs text-[#496451]">
          That's awesome! 😊
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#f5f9f5] px-4 py-2.5">
        <span className="flex-1 text-xs text-[#a0b2a4]">
          Type a message...
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#159447] text-white">
          <ArrowRight size={16} />
        </div>
      </div>
    </motion.div>

    {/* FEATURE CARDS */}
    <div className="mt-5 grid grid-cols-3 gap-3">
      {features.map((feature, index) => {
        const Icon = feature.icon;

        return (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 + index * 0.1 }}
            className="rounded-2xl border border-white/80 bg-white/65 p-3"
          >
            <Icon size={18} className="mb-2 text-[#159447]" />
            <p className="text-xs font-semibold text-[#294c34]">
              {feature.title}
            </p>
            <p className="mt-1 text-[10px] leading-4 text-[#789080]">
              {feature.description}
            </p>
          </motion.div>
        );
      })}
    </div>
  </div>

  {/* FOOTER */}
  <p className="relative z-10 text-xs text-[#829b89]">
    © 2026 Chatify. Made for better conversations.
  </p>
</section>


        {/* RIGHT LOGIN SECTION */}
        <section className="flex w-full items-center justify-center bg-white px-5 py-8 sm:px-10 lg:h-full lg:w-1/2 lg:min-h-0 lg:px-8 lg:py-5 xl:w-[45%] xl:px-14">

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-md"
          >
            {/* MOBILE LOGO */}
            <Link
              to="/login"
              className="mb-10 inline-flex items-center gap-3 lg:hidden"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#159447] text-white">
                <MessageCircle size={23} />
              </div>
              <span className="text-2xl font-bold text-[#173d27]">
                Chatify<span className="text-[#159447]">.</span>
              </span>
            </Link>

            <div className="mb-8">
              <span className="text-sm font-semibold text-[#159447]">
                WELCOME BACK
              </span>

              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#173d27] sm:text-4xl">
                Sign in to Chatify
              </h2>

              <p className="mt-3 text-sm leading-6 text-[#84958a]">
                Enter your details below to access your account.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* EMAIL */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-[#355440]"
                >
                  Email address
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-[#dce9df] bg-white px-4 transition focus-within:border-[#159447] focus-within:ring-4 focus-within:ring-green-50">
                  <Mail size={19} className="shrink-0 text-[#8ca494]" />

                  <input
                    id="email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="h-13 w-full bg-transparent text-sm text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-[#355440]"
                  >
                    Password
                  </label>

                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#159447] transition hover:text-[#106d34]"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-[#dce9df] bg-white px-4 transition focus-within:border-[#159447] focus-within:ring-4 focus-within:ring-green-50">
                  <Lock size={19} className="shrink-0 text-[#8ca494]" />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="h-13 w-full bg-transparent text-sm text-[#294c34] outline-none placeholder:text-[#b0bdb3]"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="shrink-0 text-[#8ca494] transition hover:text-[#159447]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              {/* REMEMBER */}
              <div className="flex items-center gap-2">
                <input
                  id="remember"
                  type="checkbox"
                  className="h-4 w-4 accent-[#159447]"
                />
                <label
                  htmlFor="remember"
                  className="text-sm text-[#82958a]"
                >
                  Remember me
                </label>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#159447] px-5 text-sm font-semibold text-white shadow-lg shadow-green-100 transition hover:-translate-y-0.5 hover:bg-[#117b3a] hover:shadow-green-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in to your account"}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>

            <div className="my-7 flex items-center gap-4">
              <div className="h-px flex-1 bg-[#e9f0eb]" />
              <span className="text-xs text-[#a0afa4]">
                NEW TO CHATIFY?
              </span>
              <div className="h-px flex-1 bg-[#e9f0eb]" />
            </div>

            <p className="text-center text-sm text-[#84958a]">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#159447] transition hover:text-[#106d34]"
              >
                Create account
              </Link>
            </p>

            <div className="mt-8 flex items-center justify-center gap-2 text-xs text-[#a0afa4]">
              <ShieldCheck size={15} />
              Your data is protected and secure
            </div>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
