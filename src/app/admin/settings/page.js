
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaUserCircle,
  FaEnvelope,
  FaIdBadge,
  FaSave,
  FaSyncAlt,
  FaArrowLeft,
} from "react-icons/fa";

import AdminLayout from "@/components/admin/AdminLayout";
import { useToast } from "@/context/ToastContext";

function AdminProfileContent() {
  const router = useRouter();
  const { showToast } = useToast();

  const [profile, setProfile] = useState({
    fullName: "",
    email: "",
    role: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          router.replace("/admin/login");
          return;
        }

        const response = await fetch("/api/admin/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401 || response.status === 403) {
          router.replace("/admin/login");
          return;
        }

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load profile.");
        }

        setProfile(data.profile);

        const storedAdmin = JSON.parse(
          localStorage.getItem("admin") || "{}"
        );

        localStorage.setItem(
          "admin",
          JSON.stringify({
            ...storedAdmin,
            ...data.profile,
          })
        );
      } catch (error) {
        showToast(error.message || "Unable to load profile.", "error");
      } finally {
        setLoading(false);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [router, showToast]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setProfile((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    setSaving(true);

    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        router.replace("/admin/login");
        return;
      }

      const response = await fetch("/api/admin/profile", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: profile.fullName,
          email: profile.email,
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update profile.");
      }

      setProfile(data.profile);

      const storedAdmin = JSON.parse(
        localStorage.getItem("admin") || "{}"
      );

      localStorage.setItem(
        "admin",
        JSON.stringify({
          ...storedAdmin,
          ...data.profile,
        })
      );

      showToast(data.message || "Profile updated successfully.", "success");
    } catch (error) {
      showToast(error.message || "Unable to update profile.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => router.push("/admin/dashboard")}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-600 transition hover:text-red-800"
        >
          <FaArrowLeft />
          Back to Dashboard
        </button>

        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="bg-[#680000] px-6 py-8 text-white sm:px-8">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-4xl">
                <FaUserCircle />
              </div>

              <div>
                <h1 className="text-2xl font-extrabold">My Profile</h1>
                <p className="mt-1 text-sm text-red-100">
                  Update your administrator details.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {loading ? (
              <div className="flex min-h-40 items-center justify-center gap-3 text-sm text-gray-500">
                <FaSyncAlt className="animate-spin text-red-800" />
                Loading your profile...
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Full Name
                  </label>

                  <div className="relative">
                    <FaUserCircle className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      value={profile.fullName}
                      onChange={handleChange}
                      maxLength={120}
                      required
                      autoComplete="name"
                      className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-500 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                      placeholder="Enter your full name"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Email Address
                  </label>

                  <div className="relative">
                    <FaEnvelope className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={profile.email}
                      onChange={handleChange}
                      maxLength={254}
                      required
                      autoComplete="email"
                      className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-500 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                      placeholder="Enter your email address"
                    />
                  </div>

                  <p className="mt-2 text-xs font-medium leading-5 text-gray-600">
                    Use this email address the next time you sign in.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Administrator Role
                  </label>

                  <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                    <FaIdBadge className="text-red-800" />
                    <span className="text-sm font-semibold text-gray-700">
                      {(profile.role || "").replaceAll("_", " ") || "Administrator"}
                    </span>
                    <span className="ml-auto text-xs text-gray-400">
                      Read-only
                    </span>
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => router.push("/admin/dashboard")}
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#680000] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#850000] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving ? (
                      <FaSyncAlt className="animate-spin" />
                    ) : (
                      <FaSave />
                    )}
                    {saving ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminProfilePage() {
  return (
    <AdminLayout>
      <AdminProfileContent />
    </AdminLayout>
  );
}
