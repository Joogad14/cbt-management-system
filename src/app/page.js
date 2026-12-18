import Image from "next/image";
import {
  FaGraduationCap,
  FaChalkboardTeacher,
  FaUserShield,
  FaArrowRight,
  FaShieldAlt,
  FaBolt,
  FaChartBar,
  FaLaptop,
  FaMapMarkerAlt,
  FaBars,
} from "react-icons/fa";

export default function Home() {
  const portals = [
    {
      title: "Student Portal",
      description:
        "Access your examinations, submit answers and view your academic results.",
      button: "Enter Exam",
      icon: FaGraduationCap,
      href: "/student/login",
      featured: true,
    },
    {
      title: "Teacher Portal",
      description:
        "Manage questions, assigned subjects and monitor examination results.",
      button: "Staff Portal",
      icon: FaChalkboardTeacher,
      href: "/teacher/login",
      featured: false,
    },
    {
      title: "School Admin",
      description:
        "Manage students, teachers, examinations, questions and school results.",
      button: "Administration Portal",
      icon: FaUserShield,
      href: "/admin/login",
      featured: false,
    },
  ];

  const features = [
    {
      icon: FaShieldAlt,
      title: "Secure Examination",
      text: "Safe and reliable",
    },
    {
      icon: FaBolt,
      title: "Instant Results",
      text: "Fast and accurate",
    },
    {
      icon: FaChartBar,
      title: "Easy Management",
      text: "Simple and efficient",
    },
    {
      icon: FaLaptop,
      title: "Accessible Anywhere",
      text: "Any device, anytime",
    },
  ];

  return (
    <main className="min-h-screen bg-white text-slate-800">
      {/* =====================================================
          HEADER
      ====================================================== */}
      <header className="relative z-50 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          {/* School Branding */}
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-14 w-14 shrink-0 sm:h-16 sm:w-16">
              <Image
                src="/images/school-logo.jpeg"
                alt="St. Peter Catholic College Logo"
                fill
                priority
                className="object-contain"
              />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold uppercase tracking-tight text-[#a90000] sm:text-xl">
                St. Peter Catholic College
              </h1>

              <p className="hidden text-xs font-medium text-slate-500 sm:block">
                Opposite Government College, Apata, Ibadan, Oyo State, Nigeria
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-8 md:flex">
            <a
              href="#home"
              className="font-semibold text-[#a90000] transition-colors duration-300 hover:text-[#780000]"
            >
              Home
            </a>

            <a
              href="#about"
              className="font-medium text-slate-600 transition-colors duration-300 hover:text-[#a90000]"
            >
              About Us
            </a>

            <a
              href="#contact"
              className="font-medium text-slate-600 transition-colors duration-300 hover:text-[#a90000]"
            >
              Contact
            </a>

            <a
              href="/student/login"
              className="group flex items-center gap-2 rounded-lg bg-[#b00000] px-6 py-3 font-bold text-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#8e0000] hover:shadow-xl active:scale-95"
            >
              Login
              <FaArrowRight className="text-xs transition-transform duration-300 group-hover:translate-x-1" />
            </a>
          </nav>

          {/* Mobile Menu Button */}
          {/* Mobile Navigation */}
<details className="relative md:hidden">
  <summary
    aria-label="Open navigation menu"
    className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-lg bg-red-50 text-[#a90000] transition-all duration-300 hover:bg-red-100 active:scale-90 [&::-webkit-details-marker]:hidden"
  >
    <FaBars className="text-xl" />
  </summary>

  <div className="absolute right-0 top-14 z-50 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
    <nav className="flex flex-col gap-1">
      <a
        href="#home"
        className="rounded-xl px-4 py-3 font-semibold text-[#a90000] transition-colors hover:bg-red-50"
      >
        Home
      </a>

      <a
        href="#about"
        className="rounded-xl px-4 py-3 font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-[#a90000]"
      >
        About Us
      </a>

      <a
        href="#contact"
        className="rounded-xl px-4 py-3 font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-[#a90000]"
      >
        Contact
      </a>

      <div className="my-2 border-t border-slate-100" />

      <a
        href="/student/login"
        className="flex items-center justify-center gap-2 rounded-xl bg-[#b00000] px-4 py-3 font-bold text-white transition-all duration-300 hover:bg-[#8e0000] active:scale-95"
      >
        Login
        <FaArrowRight className="text-xs" />
      </a>
    </nav>
  </div>
</details>
        </div>
      </header>

      {/* =====================================================
          HERO SECTION
      ====================================================== */}
      <section
        id="home"
        className="relative overflow-hidden bg-gradient-to-br from-white via-white to-red-50"
      >
        {/* Faded background image */}
        <div className="pointer-events-none absolute inset-0">
          <Image
            src="/images/school-buildingg.jpeg"
            alt=""
            fill
            priority
            className="object-cover opacity-[0.045]"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/40" />
        </div>

        <div className="relative mx-auto max-w-7xl px-5 py-12 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            {/* LEFT SIDE */}
            <div className="max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-4 py-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#b00000]" />

                <span className="text-xs font-bold uppercase tracking-[0.15em] text-[#a00000]">
                  Welcome to
                </span>
              </div>

              <h2 className="text-4xl font-black uppercase leading-[1.02] tracking-tight text-[#a00000] sm:text-5xl lg:text-6xl">
                St. Peter
                <br />
                Catholic College
              </h2>

              <div className="mt-6 h-1.5 w-20 rounded-full bg-[#b00000]" />

              <h3 className="mt-6 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
                Computer-Based
                <br className="hidden sm:block" />
                Examination System
              </h3>

              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                A secure and modern platform designed to make school
                examinations easier, faster and more reliable for students,
                teachers and administrators.
              </p>

              {/* Location */}
              <div className="mt-6 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-[#b00000]">
                  <FaMapMarkerAlt />
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Our Location
                  </p>

                  <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
                    Opposite Government College, Apata, Ibadan, Oyo State,
                    Nigeria
                  </p>
                </div>
              </div>
            </div>

            {/* RIGHT SIDE — MAIN IMAGE */}
            <div className="relative">
              {/* Decorative red circle */}
              <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-red-200/40 blur-3xl" />

              {/* Image Frame */}
              <div className="relative h-[340px] overflow-hidden rounded-[2rem] border-8 border-white bg-slate-100 shadow-2xl sm:h-[430px] lg:h-[500px]">
                <Image
                  src="/images/students-cbt.jpeg"
                  alt="Students taking a computer based examination"
                  fill
                  priority
                  className="object-cover transition-transform duration-700 hover:scale-105"
                />

                {/* Image overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/5" />

                {/* Image caption */}
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="rounded-2xl border border-white/20 bg-black/30 p-4 backdrop-blur-md">
                    <div className="flex items-center gap-3 text-white">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#b00000]">
                        <FaLaptop />
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-white/70">
                          Smart Assessment
                        </p>

                        <p className="font-bold">
                          Learning Through Technology
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating red accent */}
              <div className="absolute -bottom-5 -left-5 hidden h-24 w-24 rounded-2xl bg-[#b00000] shadow-xl sm:block" />

              {/* Floating white card */}
              <div className="absolute -right-5 top-10 hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-xl sm:block">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-[#b00000]">
                    <FaShieldAlt />
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Platform</p>
                    <p className="font-bold text-slate-900">Secure & Reliable</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* =================================================
              PORTAL CARDS
          ================================================== */}
          <div className="mt-16">
            <div className="mb-8 text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b00000]">
                Access Your Portal
              </p>

              <h3 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">
                Choose Your Account
              </h3>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {portals.map((portal) => {
                const Icon = portal.icon;

                return (
                  <a
                    key={portal.title}
                    href={portal.href}
                    className={`group relative overflow-hidden rounded-3xl border p-7 transition-all duration-500 hover:-translate-y-3 ${
                      portal.featured
                        ? "border-red-200 bg-gradient-to-br from-red-50 to-white shadow-lg hover:shadow-2xl"
                        : "border-slate-200 bg-white shadow-md hover:border-red-200 hover:shadow-2xl"
                    }`}
                  >
                    {/* Background decoration */}
                    <div className="absolute -right-16 -top-16 h-40 w-40 rounded-full bg-red-100/50 transition-transform duration-700 group-hover:scale-150" />

                    <div className="relative">
                      {/* Icon */}
                      <div className="flex items-center justify-between">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#b00000] text-white shadow-lg transition-all duration-500 group-hover:rotate-6 group-hover:scale-110">
                          <Icon className="text-2xl" />
                        </div>

                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-all duration-500 group-hover:bg-red-100 group-hover:text-[#b00000]">
                          <FaArrowRight className="transition-transform duration-500 group-hover:translate-x-1" />
                        </div>
                      </div>

                      <h4 className="mt-7 text-xl font-black text-slate-900">
                        {portal.title}
                      </h4>

                      <p className="mt-3 min-h-[72px] text-sm leading-6 text-slate-500">
                        {portal.description}
                      </p>

                      <div className="mt-6">
                        <span className="inline-flex items-center gap-3 rounded-xl bg-[#b00000] px-5 py-3 text-sm font-bold text-white shadow-md transition-all duration-300 group-hover:gap-5 group-hover:bg-[#8e0000] group-hover:shadow-lg group-active:scale-95">
                          {portal.button}
                          <FaArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
                        </span>
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          FEATURES
      ====================================================== */}
      <section
        id="about"
        className="border-y border-slate-100 bg-white px-5 py-10 lg:px-8"
      >
        <div className="mx-auto grid max-w-7xl overflow-hidden rounded-3xl border border-red-100 bg-red-50/60 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <div
                key={feature.title}
                className={`group flex items-center gap-4 p-6 transition-all duration-300 hover:bg-white ${
                  index !== features.length - 1
                    ? "border-b border-red-100 lg:border-b-0 lg:border-r"
                    : ""
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#b00000] text-white shadow-md transition-all duration-300 group-hover:-translate-y-1 group-hover:rotate-3">
                  <Icon />
                </div>

                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    {feature.title}
                  </h4>

                  <p className="mt-1 text-xs text-slate-500">
                    {feature.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================
          CONTACT
      ====================================================== */}
      <section
        id="contact"
        className="bg-slate-50 px-5 py-12 text-center lg:px-8"
      >
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b00000]">
            St. Peter Catholic College
          </p>

          <h2 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
            Computer-Based Examination System
          </h2>

          <p className="mt-4 text-sm leading-7 text-slate-500">
            Providing a secure, efficient and technology-driven examination
            experience for our students and staff.
          </p>

          <div className="mt-5 flex items-center justify-center gap-2 text-sm font-medium text-slate-600">
            <FaMapMarkerAlt className="text-[#b00000]" />
            Opposite Government College, Apata, Ibadan, Oyo State, Nigeria
          </div>
        </div>
      </section>

      {/* =====================================================
          FOOTER
      ====================================================== */}
      <footer className="bg-[#a90000] px-5 py-7 text-white lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
          <p className="text-sm">
            © {new Date().getFullYear()} St. Peter Catholic College. All
            rights reserved.
          </p>

          <p className="font-serif text-sm italic tracking-wide text-white/90">
            For Faith &nbsp;|&nbsp; Knowledge &nbsp;|&nbsp; Service
          </p>
        </div>
      </footer>
    </main>
  );
}