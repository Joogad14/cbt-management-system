"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

import {
  FaArrowLeft,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaShieldAlt,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";

import { useToast } from "@/context/ToastContext";

const Requirement = ({ passed, children }) => {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
          passed
            ? "bg-green-100 text-green-600"
            : "bg-slate-100 text-slate-700"
        }`}
      >
        {passed ? (
          <FaCheck className="text-[9px]" />
        ) : (
          <FaTimes className="text-[9px]" />
        )}
      </div>

      <span
        className={`text-xs ${
          passed ? "text-green-600" : "text-slate-700"
        }`}
      >
        {children}
      </span>
    </div>
  );
};

function ResetPasswordForm() {
const searchParams = useSearchParams();
const token = searchParams.get("token");
const isActivation = searchParams.get("mode") === "activate";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showNewPassword, setShowNewPassword] =
    useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);

  const { showToast } = useToast();

  const passwordChecks = {
    length: newPassword.length >= 8,
    uppercase: /[A-Z]/.test(newPassword),
    lowercase: /[a-z]/.test(newPassword),
    number: /[0-9]/.test(newPassword),
    match:
      newPassword.length > 0 &&
      confirmPassword.length > 0 &&
      newPassword === confirmPassword,
  };

  const allPasswordChecksPassed =
    passwordChecks.length &&
    passwordChecks.uppercase &&
    passwordChecks.lowercase &&
    passwordChecks.number &&
    passwordChecks.match;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      showToast(
        "This password reset link is invalid or missing.",
        "error"
      );
      return;
    }

    if (!allPasswordChecksPassed) {
      showToast(
        "Please meet all password requirements before continuing.",
        "warning"
      );
      return;
    }

    setLoading(true);

    try {
     const response = await fetch(
  isActivation
    ? "/api/teacher/activate"
    : "/api/auth/teacher/reset-password",

        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token,
            newPassword,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to reset your password. Please try again."
        );
      }

     showToast(
  isActivation
    ? "Your teacher account has been activated successfully. You can now sign in."
    : "Your password has been reset successfully. You can now sign in.",
  "success"
);

      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        window.location.assign("/teacher/login");
      }, 1800);
    } catch (error) {
      console.error("Teacher reset password error:", error);

      showToast(
        error.message ||
          "Unable to reset your password. Please try again.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100">
      <div className="min-h-screen lg:grid lg:grid-cols-[46%_54%]">

        {/* LEFT BRANDING PANEL */}
        <section className="relative hidden min-h-screen overflow-hidden bg-[#680000] lg:flex">

          {/* BACKGROUND IMAGE */}
          <div className="absolute inset-0">
            <Image
              src="/images/school-buildingg.jpeg"
              alt="St. Peter Catholic College"
              fill
              priority
              sizes="46vw"
              className="object-cover"
            />

            <div className="absolute inset-0 bg-[#680000]/55" />

            <div className="absolute inset-0 bg-gradient-to-b from-[#520000]/65 via-[#680000]/85 to-[#3f0000]/55" />
          </div>

          {/* Decorative Shapes */}
          <div className="absolute -left-32 -top-32 h-80 w-80 rounded-full border border-white/10" />

          <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full border-[40px] border-white/5" />

          <div className="absolute -right-32 -top-20 h-72 w-72 rounded-full border-[30px] border-white/5" />

          {/* Branding Content */}
          <div className="relative z-10 flex w-full flex-col justify-between px-10 py-10 xl:px-14">

            {/* School Branding */}
            <div>
              <div className="flex items-center gap-5">

                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-white p-2 shadow-2xl">
                  <Image
                    src="/images/school-logo.jpeg"
                    alt="St. Peter Catholic College Logo"
                    fill
                    priority
                    sizes="96px"
                    className="object-contain"
                  />
                </div>

                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight text-white xl:text-4xl">
                    ST. PETER
                  </h1>

                  <p className="mt-1 text-base font-bold tracking-[0.18em] text-red-100">
                    CATHOLIC COLLEGE
                  </p>

                  <div className="my-3 h-px w-56 bg-white/30" />

                  <p className="text-xs font-semibold tracking-[0.28em] text-white">
                    TEACHER PORTAL
                  </p>
                </div>

              </div>

              <p className="mt-8 text-lg font-medium italic text-red-100">
                For Faith • Knowledge • Service
              </p>
            </div>

            {/* Security Message */}
            <div className="max-w-md">

              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-2xl text-white backdrop-blur-sm">
                <FaLock />
              </div>

              <h2 className="text-2xl font-bold text-white">
                Create a new secure password.
              </h2>

              <p className="mt-3 max-w-sm text-sm leading-6 text-red-100">
                Choose a strong password to protect your
                teacher account and keep your school
                information secure.
              </p>

              <div className="mt-8 h-px w-full max-w-sm bg-white/10" />

              <p className="mt-6 text-xs leading-5 text-red-200">
                Opposite Government College, Apata, Ibadan,
                Oyo State, Nigeria.
              </p>

            </div>

          </div>
        </section>

        {/* RIGHT FORM PANEL */}
        <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white px-5 py-10 sm:px-8 lg:px-12 xl:px-20">

          {/* Decorative Background */}
          <div className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-red-50" />

          <div className="pointer-events-none absolute -bottom-32 -left-32 h-80 w-80 rounded-full bg-red-50/70" />

          <div className="relative z-10 w-full max-w-[520px]">

            {/* Mobile Branding */}
            <div className="mb-8 flex items-center justify-center lg:hidden">

              <div className="flex items-center gap-3">

                <div className="relative h-16 w-16 overflow-hidden rounded-xl bg-white p-1.5 shadow-md ring-1 ring-red-100">
                  <Image
                    src="/images/school-logo.jpeg"
                    alt="St. Peter Catholic College Logo"
                    fill
                    priority
                    sizes="64px"
                    className="object-contain"
                  />
                </div>

                <div>
                  <h1 className="text-lg font-extrabold text-[#680000]">
                    ST. PETER
                  </h1>

                  <p className="text-[10px] font-bold tracking-[0.16em] text-slate-700">
                    CATHOLIC COLLEGE
                  </p>

                  <p className="mt-1 text-[8px] font-semibold tracking-[0.18em] text-[#a90000]">
                    TEACHER PORTAL
                  </p>
                </div>

              </div>

            </div>

            {/* Back To Login */}
            <div className="mb-8">

              <Link
                href="/teacher/login"
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 transition-colors hover:text-[#a90000]"
              >
                <FaArrowLeft className="text-xs" />
                Back to Login
              </Link>

            </div>

            {/* Reset Password Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#a90000] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
              <FaLock className="text-[10px]" />
              Reset Password
            </div>

            {/* Main Icon */}
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-3xl text-[#a90000] shadow-sm ring-8 ring-red-50/50">
              <FaLock />
            </div>

            {/* Heading */}
            <div>

              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Create New Password
              </h2>

              <p className="mt-4 max-w-md text-sm leading-6 text-slate-700 sm:text-base">
                Create a strong new password for your
                teacher account.
              </p>

            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-8">

              {/* New Password */}
              <div>

                <label
                  htmlFor="newPassword"
                  className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-700"
                >
                  New Password
                </label>

                <div className="relative">

                  <FaLock className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-700" />

                  <input
                    id="newPassword"
                    type={
                      showNewPassword
                        ? "text"
                        : "password"
                    }
                    value={newPassword}
                    onChange={(e) =>
                      setNewPassword(e.target.value)
                    }
                    placeholder="Enter your new password"
                    required
                    autoComplete="new-password"
                    disabled={loading}
                    className="h-14 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-14 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-700 hover:border-slate-300 focus:border-[#a90000] focus:ring-4 focus:ring-red-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-700"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowNewPassword(
                        !showNewPassword
                      )
                    }
                    disabled={loading}
                    aria-label={
                      showNewPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#a90000] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showNewPassword ? (
                      <FaEyeSlash />
                    ) : (
                      <FaEye />
                    )}
                  </button>

                </div>

              </div>

              {/* Confirm Password */}
              <div className="mt-5">

                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-700"
                >
                  Confirm New Password
                </label>

                <div className="relative">

                  <FaLock className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-700" />

                  <input
                    id="confirmPassword"
                    type={
                      showConfirmPassword
                        ? "text"
                        : "password"
                    }
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    placeholder="Confirm your new password"
                    required
                    autoComplete="new-password"
                    disabled={loading}
                    className={`h-14 w-full rounded-xl border bg-white pl-12 pr-14 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-700 hover:border-slate-300 focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-700 ${
                      confirmPassword.length > 0
                        ? passwordChecks.match
                          ? "border-green-300 focus:border-green-500 focus:ring-green-50"
                          : "border-red-300 focus:border-red-500 focus:ring-red-50"
                        : "border-slate-200 focus:border-[#a90000] focus:ring-red-50"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(
                        !showConfirmPassword
                      )
                    }
                    disabled={loading}
                    aria-label={
                      showConfirmPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#a90000] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showConfirmPassword ? (
                      <FaEyeSlash />
                    ) : (
                      <FaEye />
                    )}
                  </button>

                </div>

              </div>

              {/* Password Requirements */}
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">

                <p className="mb-4 text-xs font-bold uppercase tracking-wide text-slate-700">
                  Password Requirements
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                  <Requirement passed={passwordChecks.length}>
                    At least 8 characters
                  </Requirement>

                  <Requirement passed={passwordChecks.uppercase}>
                    One uppercase letter
                  </Requirement>

                  <Requirement passed={passwordChecks.lowercase}>
                    One lowercase letter
                  </Requirement>

                  <Requirement passed={passwordChecks.number}>
                    One number
                  </Requirement>

                  <Requirement passed={passwordChecks.match}>
                    Passwords match
                  </Requirement>

                </div>

              </div>

              {/* Reset Button */}
              <button
                type="submit"
                disabled={
                  loading || !allPasswordChecksPassed
                }
                className="mt-6 flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#a90000] text-sm font-bold text-white shadow-lg shadow-red-900/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#850000] hover:shadow-xl active:translate-y-0 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50"
              >

                {loading ? (
                  <>
                    <FaSpinner className="animate-spin text-sm" />
                    Resetting Password...
                  </>
                ) : (
                  <>
                    <FaLock className="text-sm" />
                    Reset Password
                  </>
                )}

              </button>

            </form>

            {/* Divider */}
            <div className="my-8 flex items-center gap-4">

              <div className="h-px flex-1 bg-slate-200" />

              <span className="text-xs font-medium text-slate-700">
                OR
              </span>

              <div className="h-px flex-1 bg-slate-200" />

            </div>

            {/* Back To Login */}
            <div className="text-center">

              <Link
                href="/teacher/login"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#a90000] transition-colors hover:text-[#680000]"
              >
                <FaArrowLeft className="text-xs" />
                Back to Login
              </Link>

            </div>

            {/* Secure Card */}
            <div className="mt-10 rounded-2xl border border-red-100 bg-red-50/60 p-5 sm:p-6">

              <div className="flex items-start gap-4">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-lg text-[#a90000] shadow-sm">
                  <FaShieldAlt />
                </div>

                <div>

                  <h3 className="text-sm font-bold text-slate-900">
                    Secure &amp; Protected
                  </h3>

                  <p className="mt-2 text-xs leading-5 text-slate-700">
                    Your new password is securely encrypted
                    before it is stored. Your account remains
                    protected at all times.
                  </p>

                </div>

              </div>

            </div>

            {/* Mobile Address */}
            <div className="mt-8 text-center lg:hidden">

              <p className="text-[10px] leading-5 text-slate-700">
                St. Peter Catholic College • Apata, Ibadan,
                Oyo State, Nigeria
              </p>

              <p className="mt-1 text-[10px] font-semibold italic text-[#a90000]">
                For Faith • Knowledge • Service
              </p>

            </div>

          </div>
        </section>

      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-100">
          <div className="text-sm font-medium text-slate-700">
            Loading password reset...
          </div>
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}