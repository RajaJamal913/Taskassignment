import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn, Bell } from "lucide-react";
import { api } from "../api";

export default function Login({ onLogin }) {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // reminders returned after login
  const [reminders, setReminders] = useState([]);
  const [showRemindersModal, setShowRemindersModal] = useState(false);

  useEffect(() => {
    // clear transient errors when user types
    if (error) {
      const h = setTimeout(() => setError(null), 4000);
      return () => clearTimeout(h);
    }
  }, [error]);

  const extractError = (err) => {
    return (
      err?.response?.data?.detail || err?.response?.data?.error || err?.message || "Login failed"
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.login({ username, password, remember: rememberMe });

      // normalize various response shapes
      let incomingReminders = res?.reminders || res?.data?.reminders || [];

      // fallback: try api.getProfile if available
      if (!incomingReminders.length) {
        if (api.getProfile) {
          try {
            const profile = await api.getProfile();
            incomingReminders = profile?.reminders || [];
          } catch (err) {
            // ignore - not critical
          }
        } else {
          // fallback raw fetch as a last resort
          try {
            const profile = await fetch("/auth/profile/", { credentials: "include" });
            const pdata = await profile.json();
            incomingReminders = pdata?.reminders || [];
          } catch (err) {
            // ignore
          }
        }
      }

      if (incomingReminders.length > 0) {
        setReminders(incomingReminders);
        setShowRemindersModal(true);
      } else {
        if (onLogin) onLogin();
        navigate("/");
      }
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  function handleAcknowledgeReminders() {
    setShowRemindersModal(false);

    if (onLogin) onLogin();
    navigate("/");
  }

  function goToTask(taskId) {
    setShowRemindersModal(false);

    if (onLogin) onLogin();
    navigate(`/mytasks?task=${taskId}`);
  }

  function formatDueDate(date) {
    if (!date) return "";
    try {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const d = new Date(date + "T00:00:00");
        return d.toLocaleString();
      }
      const d = new Date(date);
      if (isNaN(d.getTime())) return date;
      return d.toLocaleString();
    } catch {
      return date;
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-4xl w-full bg-white shadow-lg rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Graphic / Brand column */}
        <div className="hidden md:flex flex-col items-center justify-center gap-6 p-8 bg-gradient-to-br from-blue-600 to-indigo-500 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-white/20 p-3">
              <Bell size={26} />
            </div>
            <div>
              <h3 className="text-2xl font-semibold">Welcome back</h3>
              <p className="text-sm opacity-90">Sign in to manage your tasks and teams.</p>
            </div>
          </div>

          <p className="text-center text-sm max-w-xs">We'll remind you about upcoming tasks right after you sign in — so you won't miss deadlines.</p>

          <div className="w-full mt-6">
            <div className="h-28 rounded-lg bg-white/10" aria-hidden />
          </div>
        </div>

        {/* Form column */}
        <div className="p-8">
          <h2 className="text-2xl font-bold mb-2 flex items-center gap-2"><LogIn size={20} /> Login</h2>
          <p className="text-sm text-gray-500 mb-6">Enter your credentials to continue.</p>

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
                className="appearance-none block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                placeholder="your-username"
                autoComplete="username"
                aria-label="username"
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
                  className="appearance-none block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  placeholder="••••••••"
                  autoComplete="current-password"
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
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="form-checkbox h-4 w-4 text-indigo-600" />
                <span>Remember me</span>
              </label>

              <Link to="/forgot-password" className="text-sm text-indigo-600 hover:underline">Forgot password?</Link>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md shadow disabled:opacity-60"
              >
                {loading ? (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                ) : null}

                <span>{loading ? "Logging in..." : "Login"}</span>
              </button>

              <Link to="/register" className="text-sm text-indigo-600 hover:underline ml-auto">Register</Link>
            </div>

            <div className="pt-4 border-t mt-2">
              <p className="text-xs text-gray-400">By continuing you agree to our <Link to="#" className="underline">Terms</Link>.</p>
            </div>
          </form>

          {/* REMINDER MODAL */}
          {showRemindersModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black opacity-40" onClick={handleAcknowledgeReminders} />

              <div className="relative z-10 w-full max-w-lg bg-white rounded shadow p-6">
                <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><Bell size={18} /> Upcoming Task Reminders</h3>
                <p className="text-sm text-gray-600 mb-3">You have {reminders.length} task{reminders.length > 1 ? "s" : ""} due soon:</p>

                <div className="max-h-60 overflow-auto mb-4">
                  <ul className="divide-y">
                    {reminders.map((task, index) => {
                      const title = task.title || `Task ${task.id || index + 1}`;
                      const due = task.due_date || task.deadline || "";

                      return (
                        <li key={task.id || index} className="py-3 flex justify-between items-start">
                          <div>
                            <div className="font-medium">{title}</div>
                            <div className="text-sm text-gray-500">Due: {formatDueDate(due)}</div>
                            {task.team?.name && <div className="text-xs text-gray-400">Team: {task.team.name}</div>}
                          </div>

                          {task.id ? (
                            <button onClick={() => goToTask(task.id)} className="text-sm px-3 py-1 border rounded hover:bg-gray-50">Open</button>
                          ) : (
                            <button onClick={handleAcknowledgeReminders} className="text-sm px-3 py-1 border rounded hover:bg-gray-50">Dismiss</button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="flex justify-end">
                  <button onClick={handleAcknowledgeReminders} className="px-4 py-2 bg-indigo-600 text-white rounded">Dismiss all</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
