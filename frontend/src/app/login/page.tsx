"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "@/components/auth-provider";

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) router.replace("/profile");
  }, [isLoading, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await signIn(email, password);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/") ? next : "/profile");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "We couldn't sign you in.";
      if (message.toLowerCase().includes("invalid login credentials")) {
        setError("That email and password combination was not recognised. Check your details and try again.");
      } else if (message.toLowerCase().includes("email not confirmed")) {
        setError("Your email has not been verified yet. Please complete sign-up first.");
      } else {
        setError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <section className="form-card">
        <Link className="text-link" href="/"><ArrowLeft size={14} /> Back to Lewura</Link>
        <div style={{ marginTop: 24 }}>
          <span className="eyebrow">Welcome back</span>
          <h1>Log in to Lewura</h1>
          <p className="form-card__intro">Sign in to manage your stays, bookings and account.</p>
        </div>
        <form className="form-stack" onSubmit={handleSubmit}>
          {error ? <div className="form-error" role="alert">{error}</div> : null}
          <div className="form-field">
            <label htmlFor="email">Email address</label>
            <div className="input-with-icon"><Mail size={17} /><input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
          </div>
          <div className="form-field">
            <label htmlFor="password">Password</label>
            <div className="input-with-icon"><LockKeyhole size={17} /><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></div>
          </div>
          <button className="btn" type="submit" disabled={isSubmitting || isLoading}>{isSubmitting ? "Signing in..." : "Log in"}</button>
        </form>
        <p className="form-card__bottom">New to Lewura? <Link href="/signup">Create an account</Link></p>
      </section>
    </div>
  );
}
