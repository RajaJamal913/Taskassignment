import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { api } from "../api";

export default function Register({ onRegister }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const validate = () => {
    if (!username.trim() || username.length < 3) {
      return "Username must be at least 3 characters";
    }
    const emailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    if (!emailRegex.test(email)) return "Please enter a valid email";
    if (password.length < 8) return "Password must be 8+ characters";
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);

    const clientValidation = validate();
    if (clientValidation) {
      setError(clientValidation);
      return;
    }

    setLoading(true);
    try {
      const response = await api.register({ username, email, password });
      // log for debugging in dev
      // console.log("Register response:", response);

      // small success feedback
      setUsername("");
      setEmail("");
      setPassword("");

      if (onRegister) onRegister();
    } catch (err) {
      // handle nested error shapes (axios / fetch / DRF)
      const msg = err?.response?.data?.detail || err?.response?.data?.error || err?.message || "Registration failed";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const passwordStrength = (() => {
    if (password.length >= 12) return "Strong";
    if (password.length >= 9) return "Good";
    if (password.length >= 6) return "Weak";
    return "Very weak";
  })();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-4xl w-full bg-white shadow-lg rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* left panel - brand / illustration */}
        <div className="hidden md:flex flex-col items-center justify-center gap-6 p-8 bg-gradient-to-br from-green-600 to-emerald-400 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-white/20 p-3">
              <UserPlus size={28} />
            </div>
            <div>
              <h3 className="text-2xl font-semibold">Create your account</h3>
              <p className="text-sm opacity-90">Quick setup — be part of the team.</p>
            </div>
          </div>

          <div className="text-center max-w-xs">
            <p className="text-sm leading-relaxed">
              Use a real email so you can recover your account. Passwords should be unique and
              at least 8 characters.
            </p>
          </div>

          <div className="w-full mt-6">
            {/* small visual element */}
            <div className="h-28 rounded-lg bg-white/10" aria-hidden />
          </div>
        </div>

        {/* right panel - form */}
        <div className="p-8">
          <h2 className="text-2xl font-bold mb-2">Register</h2>
          <p className="text-sm text-gray-500 mb-6">Create an account to manage tasks and teams.</p>

          {error && (
            <div className="mb-4 rounded-md bg-red-50 border border-red-100 p-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="appearance-none block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                placeholder="your-username"
                aria-label="username"
                required
              />
              <p className="mt-1 text-xs text-gray-400">Pick a unique handle (3+ chars).</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="appearance-none block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                placeholder="name@example.com"
                aria-label="email"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  placeholder="Choose a strong password"
                  aria-label="password"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2 top-2 p-1 rounded text-gray-500 hover:text-gray-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                <span>Password strength: <strong className="ml-1">{passwordStrength}</strong></span>
                <span>{password.length} / 64</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md shadow"
              >
                {loading ? (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                ) : null}

                <span>{loading ? "Registering..." : "Create account"}</span>
              </button>

              <Link to="/login" className="text-sm text-emerald-600 hover:underline ml-auto">
                Back to login
              </Link>
            </div>

            <div className="pt-4 border-t mt-2">
              <p className="text-xs text-gray-400">By creating an account you agree to our <Link to="#" className="underline">Terms</Link> and <Link to="#" className="underline">Privacy Policy</Link>.</p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
