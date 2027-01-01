"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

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
  FaBook,
  FaSearch,
  FaUsers,
} from "react-icons/fa";

export default function TeacherLayout({ children }) {
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] =
    useState(false);

  const [teacher, setTeacher] = useState(null);
  const [assignedCategories, setAssignedCategories] = useState([]);
  /*
   * Load logged-in teacher information.
   *
   * The teacher token is stored during teacher login.
   * We first load the cached teacher profile so the
   * navigation can display immediately.
   */
  useEffect(() => {
    const loadTeacher = async () => {
      try {
        const storedTeacher =
          localStorage.getItem("teacher");

        if (storedTeacher) {
          setTeacher(JSON.parse(storedTeacher));
        }

       const token = localStorage.getItem("teacherToken");

if (!token) {
  window.location.assign("/teacher/login");
  return;
}

// Fetch the authenticated teacher's active assignments.
const response = await fetch("/api/teacher/dashboard", {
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
  window.location.assign("/teacher/login");
  return;
}

if (!response.ok || !data.success) {
  throw new Error(
    data.message || "Unable to load teacher assignments."
  );
}

const categories = data.dashboard?.assignedCategories;

setAssignedCategories(
  Array.isArray(categories)
    ? categories.filter((category) =>
        ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(category)
      )
    : []
);

        /*
         * We will connect this to the teacher profile
         * endpoint when the teacher backend section is
         * completed.
         *
         * For now, the cached teacher information from
         * login is used throughout the layout.
         */
      } catch (error) {
        console.error(
          "Unable to load teacher profile:",
          error
        );
      }
    };

    loadTeacher();
  }, []);

  /*
   * Logout
   */
  const handleLogout = () => {
    localStorage.removeItem("teacherToken");
    localStorage.removeItem("teacher");
    localStorage.removeItem("teacherRememberMe");

    window.location.assign("/teacher/login");
  };

  /*
   * Active route checker
   */
  const isActive = (href) => {
    if (!pathname) return false;

    if (href === "/teacher/dashboard") {
      return pathname === "/teacher/dashboard";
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
    return children.some((child) =>
      isActive(child.href)
    );
  };

  /*
   * Teacher navigation
   *
   * This navigation is intentionally independent
   * of dashboard content so the layout can be reused
   * throughout the entire Teacher Portal.
   */
  const menuItems = [
    {
      label: "Dashboard",
      icon: FaHome,
      href: "/teacher/dashboard",
    },

    {
      label: "My Classes",
      icon: FaUserGraduate,
      href: "/teacher/classes",
    },

    {
      label: "Assigned Subjects",
      icon: FaBook,
      href: "/teacher/subjects",
    },

    {
      label: "Question Bank",
      icon: FaQuestionCircle,
      children: [
        {
          label: "School Students",
          href: "/teacher/questions/school-students",
        },
        {
          label: "Common Entrance",
          href: "/teacher/questions/common-entrance",
        },
      ],
    },

    
    {
      label: "Results & Reports",
      icon: FaChartPie,
      children: [
        {
          label: "School Students",
          href: "/teacher/results/school-students",
        },
        {
          label: "Common Entrance",
          href: "/teacher/results/common-entrance",
        },
      ],
    },

    {
      label: "Settings",
      icon: FaCog,
      href: "/teacher/settings",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100">
      {/* =========================================
          MOBILE OVERLAY
      ========================================== */}
      {sidebarOpen && (
        <button
          type="button"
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
              href="/teacher/dashboard"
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
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-2 text-white/80 transition hover:bg-white/10 lg:hidden"
              aria-label="Close navigation"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* =========================================
            TEACHER PROFILE
        ========================================== */}
        <div className="mx-4 mt-5 rounded-2xl bg-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-bold text-[#a90000]">
              {teacher?.fullName?.charAt(0) || "T"}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {teacher?.fullName || "Teacher"}
              </p>

              <p className="mt-0.5 text-[10px] uppercase tracking-wide text-red-200">
                Teacher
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
            {menuItems.map((item) => {
  const Icon = item.icon;

  const visibleChildren = item.children?.filter((child) => {
    if (child.href.includes("/school-students")) {
      return assignedCategories.includes("SCHOOL_STUDENTS");
    }

    if (child.href.includes("/common-entrance")) {
      return assignedCategories.includes("COMMON_ENTRANCE");
    }

    return true;
  });

  // Hide dropdown menus when the teacher has no
  // active assignment in either category.
  if (item.children && visibleChildren.length === 0) {
    return null;
  }

              /*
               * Dropdown menu
               */
              if (item.children) {
                const parentActive =
                   isParentActive(visibleChildren);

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
                      {visibleChildren.map((child) => {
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
            type="button"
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
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#a90000] transition hover:bg-red-100 lg:hidden"
                aria-label="Open navigation"
              >
                <FaBars />
              </button>

              <div className="hidden md:block">
                <h2 className="text-lg font-bold text-slate-900">
                  Teacher Portal
                </h2>

                <p className="text-xs text-slate-500">
                  Teaching, examination and academic management
                </p>
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center gap-2 sm:gap-4">
              {/* Search */}
              <button
                type="button"
                className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-[#a90000] sm:flex"
                title="Search"
                aria-label="Search"
              >
                <FaSearch />
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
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
                href="/teacher/examinations/school-students"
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
                  Teacher Workspace
                </p>
              </div>

              {/* Profile */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setProfileOpen(!profileOpen)
                  }
                  className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-100"
                  aria-label="Teacher profile"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#a90000] text-sm font-bold text-white">
                    {teacher?.fullName?.charAt(0) || "T"}
                  </div>

                  <FaChevronDown className="hidden text-[9px] text-slate-700 sm:block" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
                    <div className="border-b border-slate-100 px-3 pb-3">
                      <p className="text-sm font-bold text-slate-900">
                        {teacher?.fullName || "Teacher"}
                      </p>

                      <p className="truncate text-xs text-slate-500">
                        {teacher?.email || ""}
                      </p>

                      {teacher?.teacherId && (
                        <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-[#a90000]">
                          {teacher.teacherId}
                        </p>
                      )}
                    </div>

                    <Link
                      href="/teacher/settings"
                      onClick={() =>
                        setProfileOpen(false)
                      }
                      className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50"
                    >
                      <FaCog />

                      Settings
                    </Link>

                    <button
                      type="button"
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
            Dashboard/pages are rendered here.
        ========================================== */}
        <main>{children}</main>
      </div>
    </div>
  );
}