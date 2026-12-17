import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { adminClient } from "../lib/supabase";
import CodeBoxes from "./admin/CodeBoxes";
import type { StaffRole } from "./admin/types";

const sb = adminClient();
const ADMIN_SESSION_FLAG = "thurstech-admin-session";
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const AdminShell = lazy(() => import("./admin/AdminShell"));
type Gate = "loading" | "login" | "mfa-enroll" | "mfa-verify" | "denied" | "ready";
type StaffRow = { full_name: string; role: StaffRole; is_active: boolean };

function LogoAndHome({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <a href="/" className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand" aria-label="THURSTECH home">
        <img src="/brand/logo-icon.png" alt="" width={48} height={27} className="h-[27px] w-12 shrink-0 object-contain" />
        <span className="truncate text-lg font-bold text-navy">THURSTECH</span>
      </a>
      <a href="/" className="btn btn-outline shrink-0 !w-11 !justify-center !px-0 sm:!w-auto sm:!px-4" aria-label="Home">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" /></svg>
        <span className="hidden sm:inline">Home</span>
      </a>
      {children}
    </div>
  );
}

function AuthFallback() {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface p-4" role="status" aria-label="Loading admin">
      <div className="w-full max-w-sm animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="h-10 w-40 rounded bg-slate-200" />
        <div className="h-6 w-56 rounded bg-slate-200" />
        <div className="h-11 rounded bg-slate-200" />
        <div className="h-11 rounded bg-slate-200" />
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [gate, setGate] = useState<Gate>("loading");
  const [name, setName] = useState("");
  const [role, setRole] = useState<StaffRole>("staff");
  const [errorMessage, setErrorMessage] = useState("");
  const [securityNotice, setSecurityNotice] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [factorId, setFactorId] = useState("");
  const [busy, setBusy] = useState(false);

  const evaluate = useCallback(async () => {
    setGate("loading");
    setErrorMessage("");
    try {
      const { data: sessionData, error: sessionError } = await sb.auth.getSession();
      if (sessionError) {
        setErrorMessage("Unable to check your sign-in. Please refresh and try again.");
        setGate("denied");
        return;
      }
      const session = sessionData.session;
      if (!session) {
        setGate("login");
        return;
      }

      const [staffResult, assuranceResult, factorsResult] = await Promise.all([
        sb.from("staff")
          .select("full_name,role,is_active")
          .eq("user_id", session.user.id)
          .maybeSingle()
          .overrideTypes<StaffRow, { merge: false }>(),
        sb.auth.mfa.getAuthenticatorAssuranceLevel(),
        sb.auth.mfa.listFactors(),
      ]);

      if (staffResult.error) {
        setErrorMessage("Unable to verify this staff account. Please try again.");
        setGate("denied");
        return;
      }
      const staff = staffResult.data;
      if (!staff || !staff.is_active) {
        const { error: signOutError } = await sb.auth.signOut();
        setErrorMessage(signOutError ? "This account is not authorized for the staff area. Please sign out and contact an owner." : "This account is not an active staff account.");
        setGate("denied");
        return;
      }
      setName(staff.full_name);
      setRole(staff.role);
      if (staff.role === "owner") {
        if (assuranceResult.error || factorsResult.error) {
          setErrorMessage("Unable to verify the owner authenticator. Please try again.");
          setGate("denied");
          return;
        }
        if (assuranceResult.data.currentLevel !== "aal2") {
          const verified = factorsResult.data?.totp.find((factor) => factor.status === "verified");
          if (verified) {
            setFactorId(verified.id);
            setGate("mfa-verify");
            return;
          }
          const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp" });
          if (error || !data) {
            setErrorMessage("Authenticator setup could not be started. Please try again.");
            setGate("denied");
            return;
          }
          setFactorId(data.id);
          setQr(data.totp.qr_code);
          setSecret(data.totp.secret);
          setGate("mfa-enroll");
          return;
        }
      }
      setGate("ready");
    } catch {
      setErrorMessage("Unable to connect to the staff service. Please try again.");
      setGate("denied");
    }
  }, []);

  useEffect(() => {
    let active = true;
    const start = async () => {
      let hasSessionFlag = false;
      try {
        hasSessionFlag = sessionStorage.getItem(ADMIN_SESSION_FLAG) === "1";
      } catch {
        setErrorMessage("This browser could not verify the admin session. Please enable session storage and try again.");
      }

      if (!hasSessionFlag) {
        try {
          const { error } = await sb.auth.signOut();
          if (error) setErrorMessage("The saved staff session could not be cleared. Please try again.");
        } catch {
          setErrorMessage("The saved staff session could not be cleared. Please try again.");
        }
        if (active) setGate("login");
        return;
      }

      if (active) await evaluate();
    };
    void start();
    return () => { active = false; };
  }, [evaluate]);

  useEffect(() => {
    if (gate !== "ready") return;
    let timer = 0;
    const resetIdleTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        setSecurityNotice("Signed out for security after 15 minutes of inactivity.");
        setGate("loading");
        try {
          await signOut();
        } catch {
          setErrorMessage("The idle session could not be revoked. Please sign out and try again.");
        }
        setGate("login");
      }, IDLE_TIMEOUT_MS);
    };
    const activityEvents = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    activityEvents.forEach((event) => window.addEventListener(event, resetIdleTimer, { passive: true }));
    resetIdleTimer();
    return () => {
      window.clearTimeout(timer);
      activityEvents.forEach((event) => window.removeEventListener(event, resetIdleTimer));
    };
  }, [gate]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSecurityNotice("");
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    try {
      const { error } = await sb.auth.signInWithPassword({
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
      });
      if (error) {
        setErrorMessage("Invalid email or password.");
        return;
      }
      try {
        sessionStorage.setItem(ADMIN_SESSION_FLAG, "1");
      } catch {
        await sb.auth.signOut();
        setErrorMessage("This browser could not save the admin session. Please enable session storage and try again.");
        return;
      }
      await evaluate();
    } catch {
      setErrorMessage("Invalid email or password.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(code: string): Promise<boolean> {
    setErrorMessage("");
    setBusy(true);
    try {
      const { data: challenge, error: challengeError } = await sb.auth.mfa.challenge({ factorId });
      if (challengeError || !challenge) {
        setErrorMessage("Could not start authenticator verification. Please try again.");
        return false;
      }
      const { error } = await sb.auth.mfa.verify({ factorId, challengeId: challenge.id, code });
      return !error;
    } catch {
      setErrorMessage("Could not connect to authenticator verification. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function finishMfa() {
    await evaluate();
  }

  const signOut = async () => {
    let storageError: unknown;
    try {
      sessionStorage.removeItem(ADMIN_SESSION_FLAG);
    } catch (error) {
      storageError = error;
    }
    const { error } = await sb.auth.signOut();
    if (error) throw error;
    if (storageError) throw storageError;
  };

  if (gate === "ready") {
    return (
      <Suspense fallback={<AuthFallback />}>
        <AdminShell name={name} role={role} onSignOut={signOut} />
      </Suspense>
    );
  }

  if (gate === "loading") return <AuthFallback />;

  const showError = errorMessage && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{errorMessage}</p>;
  const showNotice = securityNotice && <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">{securityNotice}</p>;
  const panel = (title: string, content: ReactNode) => (
    <main className="grid min-h-dvh place-items-center bg-surface p-4">
      <section className="box-border w-full min-w-0 max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <LogoAndHome />
        <h1 className="mt-6 text-2xl font-bold text-navy">{title}</h1>
        {showNotice}
        {showError}
        <div className="mt-5">{content}</div>
      </section>
    </main>
  );

  if (gate === "login" || gate === "denied") {
    return panel("THURSTECH Admin", (
      <form onSubmit={(event) => void login(event)} className="space-y-4">
        <div>
          <label className="label" htmlFor="admin-email">Email</label>
          <input id="admin-email" name="email" type="email" autoComplete="username" className="field" required />
        </div>
        <div>
          <label className="label" htmlFor="admin-password">Password</label>
          <input id="admin-password" name="password" type="password" autoComplete="current-password" className="field" required minLength={12} />
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    ));
  }

  if (gate === "mfa-enroll") {
    return panel("Set up your authenticator", (
      <div className="space-y-4">
        <p className="text-sm text-slate-700">Scan this QR code with an authenticator app, then enter the six-digit code.</p>
        {qr && <img src={qr} alt="Authenticator setup QR code" width={200} height={200} className="mx-auto h-[200px] w-[200px] rounded-lg border border-slate-200 bg-white p-2" />}
        <details className="rounded-lg border border-slate-200 p-3">
          <summary className="min-h-11 cursor-pointer font-semibold text-navy">Can’t scan the code?</summary>
          <p className="mt-2 break-all font-mono text-sm text-slate-700">Manual key: {secret}</p>
        </details>
        <CodeBoxes busy={busy} onVerify={verifyCode} onVerified={() => void finishMfa()} />
      </div>
    ));
  }

  return panel("Verify your authenticator", (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">Enter the six-digit code from your authenticator app.</p>
      <CodeBoxes busy={busy} onVerify={verifyCode} onVerified={() => void finishMfa()} />
    </div>
  ));
}
