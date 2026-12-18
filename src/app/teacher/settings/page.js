
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaArrowLeft,
  FaEnvelope,
  FaIdBadge,
  FaPhone,
  FaSave,
  FaSpinner,
  FaSyncAlt,
  FaUserCircle,
  FaShieldAlt,
  FaCheckCircle,
  FaExclamationCircle,
} from "react-icons/fa";

import TeacherLayout from "@/components/teacher/TeacherLayout";
import { useToast } from "@/context/ToastContext";

const API_URL = "/api/teacher/profile";

const EMPTY_PROFILE = {
  id: "",
  teacherId: "",
  fullName: "",
  email: "",
  phone: "",
  isActive: true,
  isActivated: false,
};

export default function TeacherSettingsPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
  });


  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("teacherToken")
        : null;

    if (!token) {
      router.replace("/teacher/login");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("teacherToken");
        localStorage.removeItem("teacher");
        router.replace("/teacher/login");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load your profile.");
      }

      const loadedProfile = {
        ...EMPTY_PROFILE,
        ...data.profile,
      };

      setProfile(loadedProfile);
      setForm({
        fullName: loadedProfile.fullName || "",
        email: loadedProfile.email || "",
        phone: loadedProfile.phone || "",
      });
    } catch (err) {
      setError(err.message || "Unable to load your profile.");
    } finally {
      setLoading(false);
    }
  }, [router]);

 useEffect(() => {
  const controller = new AbortController();

  async function initializeProfile() {
    const token = localStorage.getItem("teacherToken");

    if (!token) {
      router.replace("/teacher/login");
      return;
    }

    try {
      const response = await fetch("/api/teacher/profile", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
        signal: controller.signal,
      });

      const data = await response.json();

      if (controller.signal.aborted) return;

      if (response.status === 401) {
        localStorage.removeItem("teacherToken");
        localStorage.removeItem("teacher");
        router.replace("/teacher/login");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load your profile.");
      }

      const loadedProfile = {
        ...EMPTY_PROFILE,
        ...data.profile,
      };

      setProfile(loadedProfile);
      setForm({
        fullName: loadedProfile.fullName || "",
        email: loadedProfile.email || "",
        phone: loadedProfile.phone || "",
      });
      setError("");
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message || "Unable to load your profile.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  initializeProfile();

  return () => controller.abort();
}, [router]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();

    const token = localStorage.getItem("teacherToken");

    if (!token) {
      router.replace("/teacher/login");
      return;
    }

    const fullName = form.fullName.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();

    if (!fullName) {
      showToast("Please enter your full name.", "error");
      return;
    }

    if (!email) {
      showToast("Please enter your email address.", "error");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(API_URL, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName,
          email,
          phone,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("teacherToken");
        localStorage.removeItem("teacher");
        router.replace("/teacher/login");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update your profile.");
      }

      const updatedProfile = {
        ...EMPTY_PROFILE,
        ...data.profile,
      };

      setProfile(updatedProfile);
      setForm({
        fullName: updatedProfile.fullName || "",
        email: updatedProfile.email || "",
        phone: updatedProfile.phone || "",
      });

      // Keep the cached teacher details consistent where possible.
      try {
        const cachedTeacher = JSON.parse(
          localStorage.getItem("teacher") || "{}"
        );

        localStorage.setItem(
          "teacher",
          JSON.stringify({
            ...cachedTeacher,
            fullName: updatedProfile.fullName,
            email: updatedProfile.email,
            phone: updatedProfile.phone,
            teacherId: updatedProfile.teacherId,
          })
        );
      } catch {
        // The server update succeeded even if the cached value was invalid.
      }

      showToast(
        data.message || "Profile updated successfully.",
        "success"
      );
    } catch (err) {
      showToast(
        err.message || "Unable to update your profile.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#a90000] focus:ring-4 focus:ring-red-100";

  const labelClass = "mb-2 block text-sm font-semibold text-gray-700";

  return (
    <TeacherLayout>
      <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          {/* Page heading */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
                <span>Teacher Portal</span>
                <span>/</span>
                <span className="font-medium text-[#680000]">Settings</span>
              </div>

              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                Account Settings
              </h1>

              <p className="mt-2 text-sm text-gray-500">
                Manage your personal information and account details.
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push("/teacher/dashboard")}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:border-[#680000] hover:text-[#680000]"
            >
              <FaArrowLeft />
              Back to Dashboard
            </button>
          </div>

          {/* Profile banner */}
          <div className="mb-6 overflow-hidden rounded-2xl bg-[#680000] text-white shadow-sm">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
                  <FaUserCircle className="text-4xl" />
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-red-100">
                    Teacher Profile
                  </p>

                  <h2 className="mt-1 text-xl font-bold sm:text-2xl">
                    {profile.fullName || "Teacher Account"}
                  </h2>

                  <p className="mt-1 break-all text-sm text-red-100">
                    {profile.email || "Your registered email"}
                  </p>
                </div>
              </div>

              <div
                className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${
                  profile.isActive
                    ? "bg-white text-[#680000]"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {profile.isActive ? <FaCheckCircle /> : <FaExclamationCircle />}
                {profile.isActive ? "Active Account" : "Inactive Account"}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
              <FaSpinner className="mb-3 animate-spin text-3xl text-[#680000]" />
              <p className="text-sm text-gray-500">Loading your profile...</p>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-sm">
              <div className="flex items-start gap-3">
                <FaExclamationCircle className="mt-1 shrink-0 text-xl text-red-600" />
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">
                    Unable to load profile
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">{error}</p>

                  <button
                    type="button"
                    onClick={loadProfile}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#680000] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a90000]"
                  >
                    <FaSyncAlt />
                    Try Again
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
              {/* Editable profile */}
              <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm lg:col-span-2">
                <div className="border-b border-gray-100 px-5 py-5 sm:px-7">
                  <h3 className="text-lg font-bold text-gray-900">
                    Personal Information
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Update the details associated with your teacher account.
                  </p>
                </div>

                <form onSubmit={handleSave} className="space-y-5 p-5 sm:p-7">
                  <div>
                    <label className={labelClass} htmlFor="fullName">
                      Full Name
                    </label>
                    <div className="relative">
                      <FaUserCircle className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="fullName"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        maxLength={120}
                        required
                        value={form.fullName}
                        onChange={handleChange}
                        placeholder="Enter your full name"
                        className={`${inputClass} pl-11`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="email">
                      Email Address
                    </label>
                    <div className="relative">
                      <FaEnvelope className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        required
                        value={form.email}
                        onChange={handleChange}
                        placeholder="Enter your email address"
                        className={`${inputClass} pl-11`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="phone">
                      Phone Number
                      <span className="ml-2 font-normal text-gray-400">
                        (Optional)
                      </span>
                    </label>
                    <div className="relative">
                      <FaPhone className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={30}
                        value={form.phone}
                        onChange={handleChange}
                        placeholder="Enter your phone number"
                        className={`${inputClass} pl-11`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setForm({
                          fullName: profile.fullName || "",
                          email: profile.email || "",
                          phone: profile.phone || "",
                        })
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FaSyncAlt />
                      Reset Changes
                    </button>

                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#680000] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a90000] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? (
                        <>
                          <FaSpinner className="animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <FaSave />
                          Save Changes
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </section>

              {/* Read-only account details */}
              <aside className="space-y-6">
                <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                  <div className="border-b border-gray-100 px-5 py-5">
                    <h3 className="text-lg font-bold text-gray-900">
                      Account Details
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      Your assigned account information.
                    </p>
                  </div>

                  <div className="space-y-5 p-5">
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Teacher ID
                      </p>
                      <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                        <FaIdBadge className="shrink-0 text-lg text-[#680000]" />
                        <span className="break-all text-sm font-bold text-gray-800">
                          {profile.teacherId || "Not available"}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-gray-500">
                        Your teacher ID is assigned by the school and cannot
                        be changed here.
                      </p>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Account Status
                      </p>
                      <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                        <FaShieldAlt className="shrink-0 text-lg text-[#680000]" />
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {profile.isActive ? "Active" : "Inactive"}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            {profile.isActive
                              ? "Your account is enabled."
                              : "Contact the school administrator."}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Account Activation
                      </p>
                      <div
                        className={`rounded-xl p-3 text-sm font-medium ${
                          profile.isActivated
                            ? "bg-green-50 text-green-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {profile.isActivated
                          ? "Your account is activated."
                          : "Your account activation is pending."}
                      </div>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-red-100 bg-red-50/60 p-5">
                  <div className="flex items-start gap-3">
                    <FaShieldAlt className="mt-1 shrink-0 text-lg text-[#680000]" />
                    <div>
                      <h3 className="font-bold text-gray-900">
                        Keep your account secure
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-gray-600">
                        Keep your login details private. If your account
                        information is incorrect or you need help accessing
                        your account, contact your school administrator.
                      </p>
                    </div>
                  </div>
                </section>
              </aside>
            </div>
          )}

          <footer className="mt-8 pb-4 text-center text-xs text-gray-400">
            St. Peter Catholic College · For Faith • Knowledge • Service
          </footer>
        </div>
      </div>
    </TeacherLayout>
  );
}
