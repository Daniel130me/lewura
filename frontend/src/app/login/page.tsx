import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="auth-page mx-auto min-h-dvh max-w-md px-5 py-10 sm:px-0">
      <div className="flex justify-center">
        <Logo />
      </div>
      <h1 className="mt-12 text-3xl font-extrabold tracking-[-0.04em]">
        Log in
      </h1>
      <p className="mt-4 text-sm text-muted">Welcome back to Lewura</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
