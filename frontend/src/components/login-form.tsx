"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/browser-api";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function login(formData: FormData) {
    setPending(true);
    setError("");
    try {
      await postJson("/api/auth/login", {
        email: formData.get("email"),
        password: formData.get("password"),
      });
      const destination = searchParams.get("next");
      router.replace(
        destination?.startsWith("/") && !destination.startsWith("//")
          ? destination
          : "/",
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Sign in failed. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={login} className="mt-10 grid gap-4">
      <label className="text-xs font-semibold">
        Email *
        <input
          autoComplete="email"
          className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-sm font-normal outline-none transition focus:border-brand"
          name="email"
          placeholder="Enter your email"
          required
          type="email"
        />
      </label>
      <label className="text-xs font-semibold">
        Password *
        <input
          autoComplete="current-password"
          className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-sm font-normal outline-none transition focus:border-brand"
          minLength={8}
          name="password"
          placeholder="Enter your password"
          required
          type="password"
        />
      </label>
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
        {pending ? "Signing in…" : "Log in"}
      </button>
      <p className="text-center text-xs text-muted">
        New to Lewura?{" "}
        <Link
          className="font-semibold text-brand hover:text-brand-dark"
          href="/signup"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
