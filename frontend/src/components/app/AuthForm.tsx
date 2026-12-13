"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Eye, EyeSlash, GoogleLogo } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { homeOf, loadMe } from "@/lib/me";
import { Logo } from "@/components/landing/ui";
import { hopCompanion } from "@/components/landing/companion-hop";
import "./auth-form.css";

const cast = ["rhea", "sana", "nova", "lina", "kofi"] as const;

/** The two account entry points share the landing page’s visual language and existing auth flow. */
export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  // The free server sleeps when nobody uses it; if it is slow to answer, say so instead of looking stuck.
  const [slow, setSlow] = useState(false);
  const [google, setGoogle] = useState<boolean | null>(null);

  useEffect(() => {
    // Already signed in: go straight to the workspace. These requests also wake the server while the form is filled in.
    loadMe().then((me) => router.replace(homeOf(me)), () => {});
    api<{ google: boolean }>("/api/auth-config").then((c) => setGoogle(c.google), () => setGoogle(false));
  }, [router]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setSlow(false);
    setError("");
    const timer = setTimeout(() => setSlow(true), 4000);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const { error } =
        mode === "sign-up"
          ? await authClient.signUp.email({ name: f.name, email: f.email, password: f.password })
          : await authClient.signIn.email({ email: f.email, password: f.password });
      if (error) {
        setBusy(false);
        return setError(error.message ?? "That didn't work. Check your details and try again.");
      }
      // Straight to the workspace (or onboarding); the button stays busy until it opens.
      router.replace(homeOf(await loadMe(true)));
    } catch {
      setBusy(false);
      setError("Can't reach the server right now. Try again in a moment.");
    } finally {
      clearTimeout(timer);
    }
  }

  const signingUp = mode === "sign-up";
  const title = signingUp ? "Create your account" : "Welcome back";
  return (
    <main className="au-shell">
      <header className="au-mast">
        <Link href="/" aria-label="Agent Company home" className="au-brand"><Logo /></Link>
        <Link href="/" className="au-home"><ArrowLeft size={15} aria-hidden="true" /> Back to home</Link>
      </header>

      <div className="au-workspace">
        <aside className="au-scene" aria-label="About Agent Company">
          <div className="au-scene-copy">
            <p className="au-overline"><span aria-hidden="true" /> Agent Company</p>
            <p className="au-scene-title">Make anything.<br /> Make it together.</p>
            <p className="au-scene-deck">Give your AI team an idea and review what they make.</p>
          </div>
          <div className="au-cast" aria-hidden="true">
            {cast.map((agent, i) => (
              <span key={agent} className={`au-avatar au-${agent}`}
                onPointerEnter={event => {
                  if (event.pointerType === "mouse" || event.pointerType === "pen") {
                    hopCompanion(event.currentTarget, i % 2 ? 1 : -1, true);
                  }
                }}>
                <Image src={`/hero-companions/${agent}.webp`} width={720} height={720} alt="" data-companion-hop unoptimized />
              </span>
            ))}
          </div>
          <Image className="au-branch" src="/hero-companions/benefits-bough.webp" width={1920} height={263} alt="" unoptimized />
        </aside>

        <section className="au-entry" aria-labelledby="au-title">
          <div className="au-card">
            <div className="au-card-head">
              <p className="au-overline"><span aria-hidden="true" /> {signingUp ? "Get started" : "Your workspace"}</p>
              <h1 id="au-title">{title}</h1>
              <p>{signingUp ? "Start with a new idea or bring a project you already have." : "Sign in to pick up where your team left off."}</p>
            </div>
            <form onSubmit={submit} aria-busy={busy}>
              {signingUp && (
                <div className="au-field">
                  <label htmlFor="au-name">Name</label>
                  <input id="au-name" name="name" required maxLength={60} autoComplete="name" placeholder="Your name" />
                </div>
              )}
              <div className="au-field">
                <label htmlFor="au-email">Email</label>
                <input id="au-email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" />
              </div>
              <div className="au-field">
                <label htmlFor="au-password">Password</label>
                <div className="au-password">
                  <input
                    id="au-password"
                    name="password"
                    type={passwordVisible ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete={signingUp ? "new-password" : "current-password"}
                    placeholder={signingUp ? "At least 8 characters" : "Your password"}
                  />
                  <button type="button" className="au-password-toggle" aria-label={passwordVisible ? "Hide password" : "Show password"} aria-controls="au-password"
                    onClick={() => setPasswordVisible((value) => !value)}>
                    {passwordVisible ? <EyeSlash size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {error && <p role="alert" className="au-error">{error}</p>}
              <button type="submit" disabled={busy} className="au-submit">
                {busy ? (slow ? "Waking up the server..." : "One moment...") : signingUp ? "Create account" : "Sign in"}
                {!busy && <ArrowUpRight size={16} aria-hidden="true" />}
              </button>
              {busy && slow && (
                <p role="status" className="au-note">
                  The server rests when nobody is using it. The first sign-in after a quiet spell can take up to a minute.
                </p>
              )}
            </form>

            <div className="au-divider"><span>or</span></div>
            <button type="button" className="au-google" disabled={!google}
              onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/app" })}>
              <GoogleLogo size={18} weight="bold" aria-hidden="true" /> Continue with Google
            </button>
            {google === false && <p className="au-note">Google sign-in isn&apos;t set up on this server yet.</p>}

            <p className="au-switch">
              {signingUp ? "Already have an account? " : "New here? "}
              <Link href={signingUp ? "/sign-in" : "/sign-up"}>{signingUp ? "Sign in" : "Create an account"}</Link>
            </p>
          </div>
          <nav className="au-legal" aria-label="Legal">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </nav>
        </section>
      </div>
    </main>
  );
}
