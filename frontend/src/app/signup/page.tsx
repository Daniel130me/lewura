"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck, UserRound } from "lucide-react";
import { ApiError, apiFetch, jsonBody } from "@/lib/api/client";
import type { ApiSession } from "@/lib/api/types";
import { useAuth } from "@/components/auth-provider";

type SignupStep = "email" | "code" | "profile";

export default function SignupPage() {
  const router = useRouter();
  const { acceptSession } = useAuth();
  const [step, setStep] = useState<SignupStep>("email");
  const [email, setEmail] = useState("");
  const [issuedCode, setIssuedCode] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [dob, setDob] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const result = await apiFetch<{ code: string }>("/api/auth/onboard/code", jsonBody("POST", { email }));
      setIssuedCode(result.code);
      setStep("code");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "We couldn't start sign-up.";
      setError((cause instanceof ApiError && cause.code === "exists") || message.toLowerCase().includes("conflict") || message.toLowerCase().includes("exists")
        ? "An account already exists with this email. Please log in instead."
        : message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function continueToProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (code.trim() !== issuedCode) {
      setError("That code does not match. Please check the code shown above.");
      return;
    }
    setStep("profile");
  }

  async function completeSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const session = await apiFetch<ApiSession>("/api/auth/onboard/complete", jsonBody("POST", {
        email,
        code,
        password,
        name,
        phone,
        country,
        dob,
        skipped: false,
      }));
      acceptSession(session);
      router.replace("/profile");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't finish creating your account.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <section className="form-card">
        <Link className="text-link" href="/"><ArrowLeft size={14} /> Back to Lewura</Link>
        <div style={{ marginTop: 24 }}>
          <span className="eyebrow">Join Lewura</span>
          <h1>Create your account</h1>
          <p className="form-card__intro">A few quick steps and you&apos;re ready to plan your trip.</p>
        </div>

        <div className="signup-progress">
          <span className={step === "email" ? "is-current" : "is-done"}>1. Email</span>
          <span className={step === "code" ? "is-current" : step === "profile" ? "is-done" : ""}>2. Verify</span>
          <span className={step === "profile" ? "is-current" : ""}>3. Profile</span>
        </div>

        {error ? <div className="form-error" role="alert">{error}</div> : null}

        {step === "email" ? (
          <form className="form-stack" onSubmit={requestCode}>
            <div className="form-field">
              <label htmlFor="signup-email">Email address</label>
              <div className="input-with-icon"><Mail size={17} /><input id="signup-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
            </div>
            <button className="btn" type="submit" disabled={isSubmitting}>{isSubmitting ? "Sending code..." : "Continue"}</button>
          </form>
        ) : null}

        {step === "code" ? (
          <form className="form-stack" onSubmit={continueToProfile}>
            <div className="code-panel">
              <span className="small">Email delivery is not connected yet, so the verification code is shown here for this deployment.</span>
              <strong>{issuedCode}</strong>
            </div>
            <div className="form-field">
              <label htmlFor="verification-code">Enter the 4-digit code</label>
              <input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={4} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="0000" />
            </div>
            <button className="btn" type="submit">Verify email <CheckCircle2 size={16} /></button>
            <button className="btn btn--quiet" type="button" onClick={() => setStep("email")}>Use a different email</button>
          </form>
        ) : null}

        {step === "profile" ? (
          <form className="form-stack" onSubmit={completeSignup}>
            <div className="form-field">
              <label htmlFor="full-name">Full name</label>
              <div className="input-with-icon"><UserRound size={17} /><input id="full-name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name" /></div>
            </div>
            <div className="form-field">
              <label htmlFor="phone">Phone number</label>
              <input id="phone" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+234..." />
            </div>
            <div className="form-field">
              <label htmlFor="country">Country</label>
              <input id="country" value={country} onChange={(event) => setCountry(event.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="dob">Date of birth <span className="muted">(optional)</span></label>
              <input id="dob" type="date" value={dob} onChange={(event) => setDob(event.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="new-password">Create password</label>
              <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
              <span className="form-hint">Use at least 8 characters.</span>
            </div>
            <div className="form-hint"><ShieldCheck size={14} /> Your account details are handled by Lewura&apos;s existing secure API.</div>
            <button className="btn" type="submit" disabled={isSubmitting}>{isSubmitting ? "Creating account..." : "Create account"}</button>
          </form>
        ) : null}

        <p className="form-card__bottom">Already have an account? <Link href="/login">Log in</Link></p>
      </section>
    </div>
  );
}
