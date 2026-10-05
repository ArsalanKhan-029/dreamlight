import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, Sparkles } from "lucide-react";
import { api, isDemo } from "../lib/data";
import { useToast } from "../context/ToastContext";

const ATTEMPTS_KEY = "dl_login_attempts";
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

interface Attempts {
  count: number;
  lockedUntil?: number;
}

function readAttempts(): Attempts {
  try {
    return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? '{"count":0}') as Attempts;
  } catch {
    return { count: 0 };
  }
}

export default function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const { push } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lockLeft, setLockLeft] = useState(0);

  // Live lockout countdown
  useEffect(() => {
    const tick = () => {
      const a = readAttempts();
      const left = a.lockedUntil ? Math.max(0, a.lockedUntil - Date.now()) : 0;
      setLockLeft(left);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lockLeft > 0 || busy) return;
    setBusy(true);
    setError("");

    const res = await api.login(username, password);
    setBusy(false);

    if (res.ok) {
      localStorage.removeItem(ATTEMPTS_KEY);
      onSuccess();
      return;
    }

    const attempts = readAttempts();
    const count = attempts.count + 1;
    const msg = typeof res.error === "string" && res.error ? res.error : "Invalid username or password.";
    if (count >= MAX_ATTEMPTS) {
      const lockedUntil = Date.now() + LOCK_MINUTES * 60_000;
      localStorage.setItem(ATTEMPTS_KEY, JSON.stringify({ count: 0, lockedUntil }));
      setError(`Too many failed attempts — locked for ${LOCK_MINUTES} minutes.`);
    } else {
      localStorage.setItem(ATTEMPTS_KEY, JSON.stringify({ count }));
      setError(`${msg} (${MAX_ATTEMPTS - count} attempts left before lockout.)`);
    }
    push(msg, "error");
  }

  const locked = lockLeft > 0;
  const lockMins = Math.ceil(lockLeft / 60000);

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <Sparkles size={18} />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-stone-800">Dreamlight Admin</h1>
            <p className="text-xs text-stone-400">Sign in to manage your theatre</p>
          </div>
        </div>

        {isDemo && (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            <strong>Demo mode:</strong> Supabase is not connected, so any username and a 6+
            character password unlocks this local dashboard. Data lives in this browser only.
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-500" htmlFor="admin-user">
              Username
            </label>
            <input
              id="admin-user"
              className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="dreamlight"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-500" htmlFor="admin-pass">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-pass"
                type={show ? "text" : "password"}
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 pr-10 text-sm focus:border-amber-500 focus:outline-none"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-600"
              >
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}
          {locked && (
            <p className="text-xs text-red-600">
              <Lock size={11} className="mr-1 inline" />
              Locked — try again in {lockMins} min {lockLeft > 0 ? `(${Math.ceil((lockLeft % 60000) / 1000)}s)` : ""}.
            </p>
          )}

          <button
            type="submit"
            disabled={busy || locked}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-700 disabled:opacity-50"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={14} />}
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-stone-400">
          Change your password after launch from the dashboard.
        </p>
      </div>
    </div>
  );
}
