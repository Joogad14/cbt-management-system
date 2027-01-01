"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  FaArrowRight,
  FaCheck,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaHome,
  FaLock,
  FaMapMarkerAlt,
  FaSignInAlt,
  FaShieldAlt,
  FaUsers,
  FaBook,
  FaClipboardList,
  FaFileAlt,
  FaChartBar,
  FaChalkboardTeacher,
} from "react-icons/fa";

import { useToast } from "@/context/ToastContext";

export default function TeacherLogin() {
  const router = useRouter();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!identifier.trim() || !password.trim()) {
      showToast(
        "Please enter your Teacher ID or email and password.",
        "warning"
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/teacher/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        showToast(
          data.message || "Invalid Teacher ID/email or password.",
          "error"
        );
        setLoading(false);
        return;
      }

      localStorage.setItem("teacherToken", data.token);

      localStorage.setItem(
        "teacher",
        JSON.stringify(data.teacher)
      );

      if (rememberMe) {
        localStorage.setItem("teacherRememberMe", "true");
      } else {
        localStorage.removeItem("teacherRememberMe");
      }

      showToast(
        `Welcome back, ${data.teacher.fullName}.`,
        "success"
      );

      // Give the toast time to appear before navigating.
      setTimeout(() => {
        router.push("/teacher/dashboard");
      }, 1200);
    } catch (error) {
      console.error("Teacher login error:", error);

      showToast(
        "Unable to connect to the server. Please check your connection and try again.",
        "error"
      );

      setLoading(false);
    }
  };

  const teacherFeatures = [
    {
      icon: FaUsers,
      title: "My Classes",
      subtitle: "",
    },
    {
      icon: FaBook,
      title: "Assigned",
      subtitle: "Subjects",
    },
    {
      icon: FaClipboardList,
      title: "Examination",
      subtitle: "Management",
    },
    {
      icon: FaFileAlt,
      title: "Question",
      subtitle: "Bank",
    },
    {
      icon: FaChartBar,
      title: "Results &",
      subtitle: "Reports",
    },
    {
      icon: FaChalkboardTeacher,
      title: "Teaching",
      subtitle: "Workspace",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-0 sm:p-4 lg:p-6">
      <div className="mx-auto flex min-h-screen max-w-[1500px] overflow-hidden bg-white shadow-2xl sm:min-h-[calc(100vh-2rem)] sm:rounded-[2rem] lg:min-h-[calc(100vh-3rem)]">

        {/* =====================================================
            LEFT BRANDING PANEL
        ====================================================== */}

        <section className="relative hidden w-[47%] overflow-hidden bg-[#8f0000] lg:block">

          {/* School Building */}
          <div className="absolute inset-0">
            <Image
              src="/images/school-buildingg.jpeg"
              alt=""
              fill
              priority
              className="object-cover object-center"
            />

            {/* Red overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#700000]/95 via-[#a90000]/90 to-[#650000]/95" />

            {/* Bottom stronger overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#3f0000]/70 via-transparent to-transparent" />
          </div>

          {/* Decorative Circle */}
          <div className="absolute -right-28 -top-28 h-72 w-72 rounded-full border-[70px] border-white/5" />

          {/* Decorative Dots */}
          <div className="absolute right-10 top-10 grid grid-cols-4 gap-2 opacity-20">
            {Array.from({ length: 16 }).map((_, index) => (
              <span
                key={index}
                className="h-1.5 w-1.5 rounded-full bg-white"
              />
            ))}
          </div>

          <div className="absolute -right-6 top-[35%] h-14 w-14 rounded-full bg-red-500/40" />

          {/* Content */}
          <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-14">

            {/* Top */}
            <div className="animate-admin-fade-down">

              {/* School Branding */}
              <div className="flex items-center gap-5">

                <div className="relative h-20 w-20 shrink-0">
                  <Image
                    src="/images/school-logo.jpeg"
                    alt="St. Peter Catholic College Logo"
                    fill
                    priority
                    className="object-contain drop-shadow-lg"
                  />
                </div>

                <div>
                  <h1 className="font-serif text-2xl font-black leading-tight text-white xl:text-3xl">
                    ST. PETER
                    <br />
                    CATHOLIC COLLEGE
                  </h1>

                  <p className="mt-1 text-sm font-medium italic tracking-wide text-white/90">
                    For Faith | Knowledge | Service
                  </p>
                </div>

              </div>

              {/* Portal Heading */}
              <div className="mt-16">

                <div className="flex items-center gap-3">
                  <span className="h-1 w-12 rounded-full bg-white" />
                  <span className="h-1 w-2 rounded-full bg-white/60" />
                </div>

                <p className="mt-5 text-sm font-bold uppercase tracking-[0.3em] text-white/90">
                  Teacher Portal
                </p>

                <h2 className="mt-5 max-w-xl font-serif text-4xl font-black leading-[1.05] text-white xl:text-5xl">
                  Teach Today,
                  <br />
                  Inspire
                  <br />
                  Tomorrow
                </h2>

                <p className="mt-6 max-w-xl text-sm leading-7 text-white/80 xl:text-base">
                  The St. Peter Catholic College Teacher Portal
                  provides a secure workspace for managing assigned
                  classes, subjects, examinations, questions and
                  student results.
                </p>

              </div>

              {/* Features */}
              <div className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 xl:grid-cols-3">

                {teacherFeatures.map((feature) => {
                  const Icon = feature.icon;

                  return (
                    <div
                      key={feature.title}
                      className="group flex items-center gap-3 transition-transform duration-300 hover:-translate-y-1"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-all duration-300 group-hover:scale-110 group-hover:bg-white/20">
                        <Icon className="text-sm" />
                      </div>

                      <div className="leading-tight">
                        <p className="text-xs font-bold text-white">
                          {feature.title}
                        </p>

                        {feature.subtitle && (
                          <p className="text-xs text-white/70">
                            {feature.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

              </div>
            </div>

            {/* Bottom */}
            <div className="animate-admin-fade-up mt-12">

              <div className="flex items-start gap-4">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm">
                  <FaMapMarkerAlt />
                </div>

                <p className="max-w-sm text-sm leading-6 text-white/90">
                  Opposite Government College, Apata,
                  <br />
                  Ibadan, Oyo State, Nigeria
                </p>

              </div>

            </div>
          </div>

          {/* Decorative Bottom Shape */}
          <div className="absolute -bottom-20 -left-20 h-44 w-44 rounded-full border-[35px] border-white/5" />

        </section>


        {/* =====================================================
            RIGHT LOGIN PANEL
        ====================================================== */}

        <section className="relative flex flex-1 items-center justify-center overflow-hidden bg-white px-6 py-10 sm:px-10 lg:px-12 xl:px-20">

          {/* Background Decorative Shapes */}

          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border-[55px] border-red-50" />

          <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full border-[55px] border-red-50" />

          <div className="pointer-events-none absolute left-10 top-16 h-2 w-2 rounded-full bg-red-200" />

          <div className="pointer-events-none absolute left-16 top-24 h-2 w-2 rounded-full bg-red-100" />

          {/* Main Form Container */}
          <div className="relative z-10 w-full max-w-xl animate-admin-login">

            {/* Back Home */}
            <div className="mb-12 flex justify-end">

              <Link
                href="/"
                className="group flex items-center gap-2 text-sm font-bold text-[#a90000] transition-all duration-300 hover:-translate-x-1"
              >
                <FaHome className="text-xs" />
                Back to Home
              </Link>

            </div>

            {/* Header */}
            <div>

              <span className="inline-flex items-center rounded-full bg-red-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.15em] text-[#a90000]">
                Teacher Login
              </span>

              <h2 className="mt-6 text-4xl font-black tracking-tight text-[#14213d] sm:text-5xl">
                Welcome Back
              </h2>

              <p className="mt-4 max-w-lg text-sm leading-7 text-slate-500 sm:text-base">
                Sign in to access your teacher workspace,
                assigned classes and examination tools.
              </p>

            </div>

            {/* Form */}
            <form
              onSubmit={handleSubmit}
              className="mt-9 space-y-6"
            >

              {/* Teacher ID / Email */}
              <div className="group">

                <label
                  htmlFor="identifier"
                  className="mb-2.5 block text-sm font-bold text-[#14213d]"
                >
                  Teacher ID or Email
                </label>

                <div className="relative">

                  <FaEnvelope className="absolute left-5 top-1/2 -translate-y-1/2 text-lg text-slate-700 transition-colors duration-300 group-focus-within:text-[#a90000]" />

                  <input
                    id="identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) =>
                      setIdentifier(e.target.value)
                    }
                    placeholder="Enter your Teacher ID or email"
                    required
                    autoComplete="username"
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white py-4 pl-14 pr-5 text-sm text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-700 hover:border-slate-300 focus:border-[#b00000] focus:ring-4 focus:ring-red-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-700"
                  />

                </div>
              </div>


              {/* Password */}
              <div className="group">

                <label
                  htmlFor="password"
                  className="mb-2.5 block text-sm font-bold text-[#14213d]"
                >
                  Password
                </label>

                <div className="relative">

                  <FaLock className="absolute left-5 top-1/2 -translate-y-1/2 text-lg text-slate-700 transition-colors duration-300 group-focus-within:text-[#a90000]" />

                  <input
                    id="password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white py-4 pl-14 pr-14 text-sm text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-700 hover:border-slate-300 focus:border-[#b00000] focus:ring-4 focus:ring-red-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-700"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                    disabled={loading}
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-700 transition-all duration-300 hover:scale-110 hover:text-[#a90000] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showPassword ? (
                      <FaEyeSlash />
                    ) : (
                      <FaEye />
                    )}
                  </button>

                </div>
              </div>


              {/* Remember + Forgot */}
              <div className="flex items-center justify-between gap-4">

                <label
                  className={`flex items-center gap-3 ${
                    loading
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer"
                  }`}
                >

                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) =>
                      setRememberMe(e.target.checked)
                    }
                    disabled={loading}
                    className="peer sr-only"
                  />

                  <span className="flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-white text-white transition-all duration-200 peer-checked:border-[#a90000] peer-checked:bg-[#a90000]">
                    <FaCheck className="text-[10px]" />
                  </span>

                  <span className="text-sm font-medium text-slate-700">
                    Remember me
                  </span>

                </label>

                <Link
                  href="/teacher/forgot-password"
                  className="text-sm font-bold text-[#a90000] transition-colors duration-300 hover:text-[#720000]"
                >
                  Forgot password?
                </Link>

              </div>


              {/* Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="group relative flex w-full items-center justify-center gap-4 overflow-hidden rounded-xl bg-[#ad0000] px-6 py-4 text-base font-bold text-white shadow-lg shadow-red-200 transition-all duration-300 hover:-translate-y-1 hover:bg-[#8d0000] hover:shadow-xl hover:shadow-red-200 active:translate-y-0 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-70"
              >

                {/* Button Shine */}
                <span className="absolute inset-y-0 -left-20 w-20 -skew-x-12 bg-white/20 transition-all duration-700 group-hover:left-[120%]" />

                {loading ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Signing In...
                  </>
                ) : (
                  <>
                    <FaSignInAlt className="transition-transform duration-300 group-hover:translate-x-1" />
                    Sign In
                    <FaArrowRight className="text-sm transition-transform duration-300 group-hover:translate-x-2" />
                  </>
                )}

              </button>

            </form>


            {/* Secure Login Divider */}
            <div className="my-8 flex items-center gap-4">

              <div className="h-px flex-1 bg-slate-200" />

              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <FaShieldAlt className="text-[#a90000]" />
                Secure Login
              </div>

              <div className="h-px flex-1 bg-slate-200" />

            </div>


            {/* Secure Card */}
            <div className="flex items-center gap-5 rounded-2xl border border-red-100 bg-red-50/60 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md">

              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-100 text-[#a90000]">
                <FaShieldAlt className="text-xl" />
              </div>

              <div>

                <h3 className="text-sm font-black text-[#14213d]">
                  Secure & Protected
                </h3>

                <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
                  Your teacher account and school information
                  are protected with industry-standard
                  security measures.
                </p>

              </div>

            </div>


            {/* Mobile School Info */}
            <div className="mt-8 border-t border-slate-100 pt-6 text-center lg:hidden">

              <p className="text-xs font-bold uppercase tracking-wider text-[#a90000]">
                St. Peter Catholic College
              </p>

              <p className="mt-2 text-xs text-slate-500">
                For Faith | Knowledge | Service
              </p>

              <p className="mt-2 text-xs text-slate-700">
                Opposite Government College, Apata, Ibadan, Oyo State
              </p>

            </div>

          </div>

        </section>

      </div>
    </main>
  );
}