"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/browser-api";

type Step = "email" | "verify" | "password";
const VERIFICATION_CODE_LENGTH = 4;

export function SignupForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [devCode, setDevCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setError("");
    try {
      if (step === "email") {
        const value = String(formData.get("email") ?? "")
          .trim()
          .toLowerCase();
        const result = await postJson<{
          next: "verify" | "password";
          devCode?: string;
        }>("/api/auth/email", { email: value });
        setEmail(value);
        setDevCode(result.devCode ?? "");
        setStep(result.next);
      } else if (step === "verify") {
        await postJson("/api/auth/verify", {
          email,
          code: formData.get("code"),
        });
        setStep("password");
      } else {
        const password = String(formData.get("password") ?? "");
        if (password !== formData.get("confirmPassword"))
          throw new Error("Passwords do not match.");
        await postJson("/api/auth/password", { email, password });
        router.replace("/profile?welcome=1");
        router.refresh();
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not create your account.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={submit} className="mt-12 grid gap-4">
      {step === "email" ? (
        <label className="text-xs font-semibold">
          Email *
          <input
            autoComplete="email"
            className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-sm font-normal outline-none focus:border-brand"
            name="email"
            placeholder="Enter your email"
            required
            type="email"
          />
        </label>
      ) : null}
      {step === "verify" ? (
        <>
          <p className="text-sm leading-6 text-muted">
            Enter the verification code sent to{" "}
            <strong className="text-ink">{email}</strong>.
          </p>
          {devCode ? (
            <p
              className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
              role="status"
            >
              Temporary verification code: <strong>{devCode}</strong>
            </p>
          ) : null}
          <label className="text-sm font-semibold">
            Verification code
            <input
              autoComplete="one-time-code"
              className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 font-mono text-lg tracking-[0.3em] outline-none focus:border-brand"
              inputMode="numeric"
              maxLength={VERIFICATION_CODE_LENGTH}
              name="code"
              pattern={`[0-9]{${VERIFICATION_CODE_LENGTH}}`}
              required
            />
          </label>
        </>
      ) : null}
      {step === "password" ? (
        <>
          <h2 className="-mt-7 text-3xl font-extrabold tracking-[-0.04em]">
            Create password
          </h2>
          <p className="text-sm text-muted">
            Sign up to start booking luxury stays
          </p>
          <label className="text-xs font-semibold">
            Password *
            <input
              autoComplete="new-password"
              className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-sm font-normal outline-none focus:border-brand"
              minLength={8}
              name="password"
              placeholder="At least 8 characters"
              required
              type="password"
            />
          </label>
          <label className="text-xs font-semibold">
            Confirm password *
            <input
              autoComplete="new-password"
              className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-sm font-normal outline-none focus:border-brand"
              minLength={8}
              name="confirmPassword"
              placeholder="Repeat your password"
              required
              type="password"
            />
          </label>
        </>
      ) : null}
      {error ? (
        <p
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <button
        className="rounded-full bg-brand px-5 py-3.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending
          ? "Please wait…"
          : step === "email"
            ? "Confirm email"
            : step === "verify"
              ? "Verify email"
              : "Sign up"}
      </button>
      <p className="mt-5 text-xs text-muted">
        Already have an account?{" "}
        <Link className="font-semibold text-brand underline" href="/login">
          Login
        </Link>
      </p>
      <div className="my-5 flex items-center gap-4 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        or
      </div>
      <button
        className="rounded-full border border-line bg-white px-5 py-4 text-sm font-semibold"
        type="button"
      >
        🇬 Continue with Google
      </button>
      <button
        className="rounded-full border border-line bg-white px-5 py-4 text-sm font-semibold"
        type="button"
      >
        ◉ Continue with Apple
      </button>
    </form>
  );
}
