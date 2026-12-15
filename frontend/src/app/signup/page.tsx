import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { SignupForm } from "@/components/signup-form";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <div className="auth-page mx-auto min-h-dvh max-w-md px-5 py-10 sm:px-0">
      <div className="flex justify-center">
        <Logo />
      </div>
      <h1 className="mt-12 text-3xl font-extrabold tracking-[-0.04em]">
        Create account
      </h1>
      <p className="mt-10 text-sm text-muted">Enter your email</p>
      <SignupForm />
    </div>
  );
}
