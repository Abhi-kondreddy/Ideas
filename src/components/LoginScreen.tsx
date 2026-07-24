import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { LogIn, UserPlus, Loader2, Sparkles, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useAccount } from "../store/useAccount";
import PasswordInput from "./PasswordInput";

type Mode = "login" | "signup" | "forgot";

export default function LoginScreen() {
  const { login, signup, requestReset, busy, authError, clearAuthError } = useAccount();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetSent, setResetSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    // Email is trimmed; the password is sent as-typed. The server tolerates
    // surrounding whitespace on login and normalizes it on signup.
    const em = email.trim();
    if (mode === "login") await login(em, password);
    else if (mode === "signup") await signup(em, password);
    else {
      const ok = await requestReset(em);
      if (ok) setResetSent(true);
    }
  };

  const swap = (next: Mode) => {
    setMode(next);
    setResetSent(false);
    clearAuthError();
  };

  return (
    <div
      className="grid min-h-screen place-items-center px-5 py-10"
      style={{
        backgroundImage:
          "radial-gradient(1200px 600px at 50% -10%, rgba(168,85,247,0.18), transparent), linear-gradient(180deg, #05060a, #0a0b12)",
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-sm"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 shadow-glow">
            <Sparkles size={26} className="text-white" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">Creator OS</h1>
          <p className="mt-1 text-sm text-white/50">
            {mode === "login"
              ? "Sign in to sync your creator data."
              : mode === "signup"
              ? "Create an account to save everything to the cloud."
              : "Enter your email and we'll send a reset link."}
          </p>
        </div>

        {mode === "forgot" && resetSent ? (
          <div className="card space-y-4 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-300">
              <CheckCircle2 size={22} />
            </div>
            <div className="text-sm text-white/70">
              If an account exists for <span className="text-white">{email.trim()}</span>, a password reset link is on its way.
            </div>
            <button className="btn-primary w-full" onClick={() => swap("login")}>
              <ArrowLeft size={16} /> Back to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="card space-y-4">
            <div>
              <label className="label">Email</label>
              <input
                className="input"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoFocus
              />
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="label">Password</label>
                  {mode === "login" && (
                    <button
                      type="button"
                      className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300 hover:text-violet-200"
                      onClick={() => swap("forgot")}
                    >
                      Forgot?
                    </button>
                  )}
                </div>
                <PasswordInput
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "login" ? "Your password" : "At least 6 characters"}
                />
              </div>
            )}

            {authError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
                {authError}
              </div>
            )}

            <button
              className="btn-primary w-full"
              type="submit"
              disabled={busy || !email || (mode !== "forgot" && !password)}
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Please wait…
                </>
              ) : mode === "login" ? (
                <>
                  <LogIn size={16} /> Sign In
                </>
              ) : mode === "signup" ? (
                <>
                  <UserPlus size={16} /> Create Account
                </>
              ) : (
                <>
                  <Mail size={16} /> Send Reset Link
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-4 text-center text-sm text-white/50">
          {mode === "login" ? (
            <>
              New here?{" "}
              <button className="font-semibold text-violet-300 hover:text-violet-200" onClick={() => swap("signup")}>
                Create an account
              </button>
            </>
          ) : mode === "signup" ? (
            <>
              Already have an account?{" "}
              <button className="font-semibold text-violet-300 hover:text-violet-200" onClick={() => swap("login")}>
                Sign in
              </button>
            </>
          ) : (
            <button className="font-semibold text-violet-300 hover:text-violet-200" onClick={() => swap("login")}>
              Back to sign in
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
