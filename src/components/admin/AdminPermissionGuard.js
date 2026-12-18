"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FaArrowLeft, FaLock } from "react-icons/fa";
import { hasPermission } from "@/lib/adminPermissions";

export default function AdminPermissionGuard({
  permission,
  children,
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let isMounted = true;

    async function checkPermission() {
      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          router.replace("/admin/login");
          return;
        }

        const response = await fetch(
          "/api/admin/dashboard",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success || !data.admin) {
          localStorage.removeItem("adminToken");
          localStorage.removeItem("admin");

          router.replace("/admin/login");
          return;
        }

        if (
          !hasPermission(
            data.admin.role,
            permission
          )
        ) {
          if (isMounted) {
            setStatus("denied");
          }

          return;
        }

        if (isMounted) {
          setStatus("allowed");
        }
      } catch (error) {
        console.error(
          "Permission check error:",
          error
        );

        if (isMounted) {
          setStatus("error");
        }
      }
    }

    checkPermission();

    return () => {
      isMounted = false;
    };
  }, [permission, router, pathname]);

  if (status === "loading") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[#680000]" />

          <p className="text-sm font-medium text-gray-600">
            Checking access...
          </p>
        </div>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-lg border border-gray-100">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
            <FaLock className="text-3xl text-[#680000]" />
          </div>

          <h1 className="text-2xl font-bold text-gray-800">
            Access Denied
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            You do not have permission to access
            this section of the administrator
            dashboard.
          </p>

          <p className="mt-2 text-sm text-gray-500">
            Please contact the Super Administrator
            if you believe you should have access.
          </p>

          <button
            type="button"
            onClick={() =>
              router.push("/admin/dashboard")
            }
            className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#680000] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000]"
          >
            <FaArrowLeft />
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-lg border border-gray-100">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
            <FaLock className="text-3xl text-[#680000]" />
          </div>

          <h1 className="text-2xl font-bold text-gray-800">
            Unable to Verify Access
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            We could not verify your administrator
            permissions. Please try again.
          </p>

          <button
            type="button"
            onClick={() =>
              window.location.reload()
            }
            className="mt-7 rounded-lg bg-[#680000] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return children;
}