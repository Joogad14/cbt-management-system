"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasPermission } from "@/lib/adminPermissions";

import {
  FaBars,
  FaBell,
  FaCalendarAlt,
  FaChartPie,
  FaChevronDown,
  FaClipboardList,
  FaCog,
  FaDatabase,
  FaHome,
  FaQuestionCircle,
  FaSignOutAlt,
  FaTimes,
  FaUserGraduate,
  FaUsers,
  FaUserTie,
  FaBook,
  FaSearch,
} from "react-icons/fa";

export default function AdminLayout({ children }) {
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [admin, setAdmin] = useState(null);

  /*
   * Load logged-in admin information.
   *
   * IMPORTANT:
   * We do NOT block the entire layout while this loads.
   * This keeps the sidebar and top navigation persistent.
   */
  useEffect(() => {
    const loadAdmin = async () => {
      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          return;
        }

        const response = await fetch("/api/admin/dashboard", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (response.ok && data.success) {
          setAdmin(data.admin);
        }
      } catch (error) {
        console.error("Unable to load admin profile:", error);
      }
    };

    loadAdmin();
  }, []);

  /*
   * Logout
   */
  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("admin");

    window.location.href = "/admin/login";
  };

  /*
   * Active route checker
   */
  const isActive = (href) => {
    if (!pathname) return false;

    if (href === "/admin/dashboard") {
      return pathname === "/admin/dashboard";
    }

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  };

  /*
   * Check whether a dropdown parent contains
   * the currently active page.
   */
  const isParentActive = (children) => {
    return children.some((child) => isActive(child.href));
  };

  /*
   * Sidebar menu
   */
  const menuItems = [
  {
    label: "Dashboard",
    icon: FaHome,
    href: "/admin/dashboard",
    permission: "dashboard",
  },

  {
    label: "Students",
    icon: FaUserGraduate,
    permission: "students",
    children: [
      {
        label: "School Students",
        href: "/admin/students/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/students/common-entrance",
      },
      {
        label: "Promotion",
        href: "/admin/students/promotion",
      },
    ],
  },

  {
    label: "Teachers",
    icon: FaUserTie,
    href: "/admin/teachers",
    permission: "teachers",
  },

  {
    label: "Administrators",
    icon: FaUsers,
    href: "/admin/admins",
    permission: "administrators",
  },

  {
    label: "Classes",
    icon: FaBook,
    permission: "classes",
    children: [
      {
        label: "School Students",
        href: "/admin/classes/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/classes/common-entrance",
      },
    ],
  },

  {
    label: "Subjects",
    icon: FaBook,
    permission: "subjects",
    children: [
      {
        label: "School Students",
        href: "/admin/subjects/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/subjects/common-entrance",
      },
    ],
  },

  {
    label: "Question Bank",
    icon: FaQuestionCircle,
    permission: "questions",
    children: [
      {
        label: "School Students",
        href: "/admin/questions/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/questions/common-entrance",
      },
    ],
  },

  {
    label: "Examinations",
    icon: FaClipboardList,
    permission: "examinations",
    children: [
      {
        label: "School Students",
        href: "/admin/examinations/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/examinations/common-entrance",
      },
    ],
  },

  {
    label: "Exam Access Codes",
    icon: FaDatabase,
    permission: "securityCodes",
    children: [
      {
        label: "School Students",
        href: "/admin/security-codes/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/security-codes/common-entrance",
      },
    ],
  },

  {
    label: "Results & Reports",
    icon: FaChartPie,
    permission: "results",
    children: [
      {
        label: "School Students",
        href: "/admin/results/school-students",
      },
      {
        label: "Common Entrance",
        href: "/admin/results/common-entrance",
      },
    ],
  },

  {
    label: "Settings",
    icon: FaCog,
    href: "/admin/settings",
    permission: "settings",
  },
];

  return (
    <div className="min-h-screen bg-slate-100">
      {/* =========================================
          MOBILE OVERLAY
      ========================================== */}
      {sidebarOpen && (
        <button
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* =========================================
          SIDEBAR
      ========================================== */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-[280px] flex-col bg-[#680000] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full"
        }`}
      >
        {/* Sidebar Header */}
        <div className="border-b border-white/10 px-5 py-5">
          <div className="flex items-center justify-between">
            <Link
              href="/admin/dashboard"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3"
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white p-1">
                <Image
                  src="/images/school-logo.jpeg"
                  alt="St. Peter Catholic College"
                  fill
                  className="object-contain"
                />
              </div>

              <div className="min-w-0">
                <h1 className="text-sm font-extrabold leading-tight">
                  ST. PETER
                </h1>

                <p className="text-[11px] font-semibold tracking-wide text-red-100">
                  CATHOLIC COLLEGE
                </p>

                <p className="mt-1 text-[9px] italic text-red-200">
                  For Faith • Knowledge • Service
                </p>
              </div>
            </Link>

            {/* Mobile Close */}
            <button
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-2 text-white/80 transition hover:bg-white/10 lg:hidden"
              aria-label="Close navigation"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* =========================================
            ADMIN PROFILE
        ========================================== */}
        <div className="mx-4 mt-5 rounded-2xl bg-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-bold text-[#a90000]">
              {admin?.fullName?.charAt(0) || "A"}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {admin?.fullName || "Administrator"}
              </p>

              <p className="mt-0.5 text-[10px] uppercase tracking-wide text-red-200">
                {admin?.role?.replaceAll("_", " ") ||
                  "Administrator"}
              </p>
            </div>
          </div>
        </div>

        {/* =========================================
            NAVIGATION
        ========================================== */}
        <nav className="mt-6 flex-1 overflow-y-auto px-4 pb-4">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-red-200">
            Main Menu
          </p>

          <div className="space-y-1">
            {menuItems
            .filter((item) =>
                admin?.role
                ? hasPermission(
                    admin.role,
                    item.permission
                    )
                : false
            )
            .map((item) => {
                const Icon = item.icon;

              /*
               * Dropdown menu
               */
              if (item.children) {
                const parentActive = isParentActive(
                  item.children
                );

                return (
                  <details
                    key={item.label}
                    open={parentActive}
                    className="group"
                  >
                    <summary
                      className={`flex cursor-pointer list-none items-center justify-between rounded-xl px-3 py-3 text-sm font-medium transition [&::-webkit-details-marker]:hidden ${
                        parentActive
                          ? "bg-white/10 text-white"
                          : "text-red-100 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="text-sm" />

                        {item.label}
                      </span>

                      <FaChevronDown className="text-[10px] transition-transform group-open:rotate-180" />
                    </summary>

                    <div className="ml-8 mt-1 space-y-1 border-l border-white/10 pl-3">
                      {item.children.map((child) => {
                        const childActive = isActive(
                          child.href
                        );

                        return (
                          <Link
                            key={child.label}
                            href={child.href}
                            onClick={() =>
                              setSidebarOpen(false)
                            }
                            className={`block rounded-lg px-3 py-2 text-xs transition ${
                              childActive
                                ? "bg-white font-bold text-[#850000]"
                                : "text-red-100 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            {child.label}
                          </Link>
                        );
                      })}
                    </div>
                  </details>
                );
              }

              /*
               * Normal menu item
               */
              const active = isActive(item.href);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-white text-[#850000] shadow-lg"
                      : "text-red-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="text-sm" />

                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* =========================================
            LOGOUT
        ========================================== */}
        <div className="border-t border-white/10 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-100 transition hover:bg-white/10 hover:text-white"
          >
            <FaSignOutAlt />

            Logout
          </button>
        </div>
      </aside>

      {/* =========================================
          MAIN AREA
      ========================================== */}
      <div className="min-h-screen lg:ml-[280px]">
        {/* =========================================
            TOP BAR
        ========================================== */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-[76px] items-center justify-between px-4 sm:px-6 lg:px-8">
            {/* Left */}
            <div className="flex items-center gap-4">
              {/* Mobile Menu */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#a90000] transition hover:bg-red-100 lg:hidden"
                aria-label="Open navigation"
              >
                <FaBars />
              </button>

              <div className="hidden md:block">
                <h2 className="text-lg font-bold text-slate-900">
                  Administration Portal
                </h2>

                <p className="text-xs text-slate-500">
                  School management and examination control
                </p>
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center gap-2 sm:gap-4">
              {/* Search */}
              <button
                className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-[#a90000] sm:flex"
                title="Search"
              >
                <FaSearch />
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() =>
                    setNotificationsOpen(
                      !notificationsOpen
                    )
                  }
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-red-50 hover:text-[#a90000]"
                  aria-label="Notifications"
                >
                  <FaBell />

                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-600 ring-2 ring-white" />
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">
                        Notifications
                      </h3>

                      <span className="rounded-full bg-red-50 px-2 py-1 text-[10px] font-bold text-[#a90000]">
                        0 New
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4 text-center">
                      <FaBell className="mx-auto mb-2 text-xl text-slate-300" />

                      <p className="text-xs text-slate-500">
                        No new notifications
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Calendar */}
              <Link
                href="/admin/examinations/school-students"
                className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-red-50 hover:text-[#a90000] sm:flex"
                title="Examination Calendar"
              >
                <FaCalendarAlt />
              </Link>

              {/* Date */}
              <div className="hidden border-l border-slate-200 pl-4 text-right xl:block">
                <p className="text-xs font-bold text-slate-800">
                  {new Date().toLocaleDateString(
                    "en-NG",
                    {
                      timeZone: "Africa/Lagos",
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }
                  )}
                </p>

                <p className="text-[10px] text-slate-700">
                  School Administration
                </p>
              </div>

              {/* Profile */}
              <div className="relative">
                <button
                  onClick={() =>
                    setProfileOpen(!profileOpen)
                  }
                  className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-100"
                  aria-label="Admin profile"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#a90000] text-sm font-bold text-white">
                    {admin?.fullName?.charAt(0) || "A"}
                  </div>

                  <FaChevronDown className="hidden text-[9px] text-slate-700 sm:block" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
                    <div className="border-b border-slate-100 px-3 pb-3">
                      <p className="text-sm font-bold text-slate-900">
                        {admin?.fullName ||
                          "Administrator"}
                      </p>

                      <p className="truncate text-xs text-slate-500">
                        {admin?.email || ""}
                      </p>
                    </div>

                    <Link
                      href="/admin/settings"
                      onClick={() => setProfileOpen(false)}
                      className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50"
                    >
                      <FaCog />

                      Settings
                    </Link>

                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-600 transition hover:bg-red-50"
                    >
                      <FaSignOutAlt />

                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* =========================================
            PAGE CONTENT
        ========================================== */}
        
        <main className="min-w-0">
            {children}
        </main>
      </div>
    </div>
  );
}