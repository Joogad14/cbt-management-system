"use client";

import { useEffect, useMemo, useState } from "react";
import {
FaArrowRight,
FaCheck,
FaChevronDown,
FaExclamationTriangle,
FaGraduationCap,
FaHistory,
FaSearch,
FaTimes,
FaUserGraduate,
FaUsers,
} from "react-icons/fa";

import AdminLayout from "@/components/admin/AdminLayout";
import { useToast } from "@/context/ToastContext";

const EMPTY_STATS = {
totalStudents: 0,
eligibleStudents: 0,
selectedStudents: 0,
classesRepresented: 0,
};

const normalizeClassName = (name = "") => {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
};

const CLASS_PROGRESSION = {
  JSS1A: "JSS2A",
  JSS1B: "JSS2B",
  JSS1C: "JSS2C",

  JSS2A: "JSS3A",
  JSS2B: "JSS3B",
  JSS2C: "JSS3C",

  JSS3A: "SSS1ART",
  JSS3B: "SSS1COMMERCIAL",
  JSS3C: "SSS1SCIENCE",

  SSS1ART: "SSS2ART",
  SSS1COMMERCIAL: "SSS2COMMERCIAL",
  SSS1SCIENCE: "SSS2SCIENCE",

  SSS2ART: "SSS3ART",
  SSS2COMMERCIAL: "SSS3COMMERCIAL",
  SSS2SCIENCE: "SSS3SCIENCE",
};

function getClassNameFromObject(classItem) {
if (!classItem) return "";

if (typeof classItem === "string") {
return classItem;
}

return classItem.name || "";
}

function getClassDisplayName(classItem) {
if (!classItem) return "";

const name =
typeof classItem === "string"
? classItem
: classItem.name || "";

return name;
}

function getClassIdFromStudent(student) {
if (!student?.currentClass) return "";

if (typeof student.currentClass === "string") {
return student.currentClass;
}

return student.currentClass._id || "";
}

function StatCard({ icon, title, value, description }) {
return ( <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"> <div className="flex items-start justify-between gap-4"> <div> <p className="text-sm font-medium text-slate-500">
{title} </p>


      <h3 className="mt-2 text-2xl font-bold text-slate-800">
        {value}
      </h3>

      {description && (
        <p className="mt-1 text-xs text-slate-700">
          {description}
        </p>
      )}
    </div>

    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#a90000]/10 text-[#a90000]">
      {icon}
    </div>
  </div>
</div>


);
}

function ModalShell({
title,
children,
onClose,
closeDisabled = false,
width = "max-w-lg",
}) {
return ( <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
<div
className={`w-full ${width} max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl`}
> <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4"> <h2 className="text-lg font-bold text-slate-800">
{title} </h2>


      <button
        type="button"
        onClick={onClose}
        disabled={closeDisabled}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <FaTimes />
      </button>
    </div>

    <div className="p-5">{children}</div>
  </div>
</div>

);
}

function EmptyState({ message }) {
return ( <div className="flex flex-col items-center justify-center px-6 py-14 text-center"> <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-700"> <FaUserGraduate className="text-xl" /> </div>


  <h3 className="mt-4 text-base font-bold text-slate-900">
    No students found
  </h3>

  <p className="mt-1 max-w-md text-sm text-slate-500">
    {message}
  </p>
</div>


);
}

export default function PromotionPage() {
const { showToast } = useToast();

const [students, setStudents] = useState([]);
const [classes, setClasses] = useState([]);
const [stats, setStats] = useState(EMPTY_STATS);

// Initial loading starts as true.
// We deliberately do not call setLoading(true) from useEffect.
const [loading, setLoading] = useState(true);

const [search, setSearch] = useState("");
const [currentClass, setCurrentClass] = useState("");
const [selectedStudents, setSelectedStudents] = useState([]);

const [promotionModal, setPromotionModal] = useState(false);
const [promoting, setPromoting] = useState(false);

const [historyModal, setHistoryModal] = useState(false);
const [history, setHistory] = useState([]);
const [historyLoading, setHistoryLoading] = useState(false);

/*

* ---
* INITIAL PROMOTION DATA
* ---
*
* Important:
* We do NOT call a function here that immediately performs
* setState().
*
* The API requests are awaited first, and state is updated
* only after the asynchronous requests have completed.
*
* This avoids the React 19 / Next.js set-state-in-effect
* warning.
  */
  useEffect(() => {
  let cancelled = false;


async function loadPromotionData() {



  try {
    const token = localStorage.getItem("adminToken");

    if (!token) {
      window.location.assign("/admin/login");
      return;
    }

    const [studentsResponse, classesResponse] =
      await Promise.all([
        fetch(
          "/api/admin/students?category=SCHOOL_STUDENTS",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        ),
        fetch(
          "/api/admin/classes?category=SCHOOL_STUDENTS",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        ),
      ]);

    const studentsData = await studentsResponse.json();
    const classesData = await classesResponse.json();

    if (!studentsResponse.ok || !studentsData.success) {
      throw new Error(
        studentsData.message ||
          "Unable to load School Students."
      );
    }

    if (!classesResponse.ok || !classesData.success) {
      throw new Error(
        classesData.message ||
          "Unable to load School Student classes."
      );
    }

    if (cancelled) return;

    /*
     * Only School Student classes are allowed here.
     * This is an additional frontend safeguard.
     */
    const schoolClasses = (classesData.classes || []).filter(
      (classItem) =>
        classItem.category === "SCHOOL_STUDENTS" &&
        classItem.isActive !== false
    );

    /*
     * Only active School Students are eligible.
     */
    const schoolStudents = (studentsData.students || []).filter(
      (student) =>
        student.studentType === "SCHOOL_STUDENT" &&
        student.status === "ACTIVE" &&
        student.currentClass &&
        typeof student.currentClass === "object" &&
        student.currentClass.category === "SCHOOL_STUDENTS"
    );

    /*
     * Some API responses may return currentClass as an ID.
     * We still keep those students because the backend remains
     * the final authority.
     */
    const fallbackSchoolStudents = (
      studentsData.students || []
    ).filter(
      (student) =>
        student.studentType === "SCHOOL_STUDENT" &&
        student.status === "ACTIVE" &&
        student.currentClass &&
        typeof student.currentClass === "string"
    );

    const eligibleStudents = [
      ...schoolStudents,
      ...fallbackSchoolStudents,
    ];

    /*
     * Remove accidental duplicate student records.
     */
    const uniqueStudents = Array.from(
      new Map(
        eligibleStudents.map((student) => [
          student._id,
          student,
        ])
      ).values()
    );

    /*
     * Calculate the number of different classes represented.
     */
    const representedClasses = new Set(
      uniqueStudents
        .map((student) =>
          getClassIdFromStudent(student)
        )
        .filter(Boolean)
    );

    setStudents(uniqueStudents);
    setClasses(schoolClasses);

    setStats({
      totalStudents: uniqueStudents.length,
      eligibleStudents: uniqueStudents.length,
      selectedStudents: 0,
      classesRepresented: representedClasses.size,
    });
  } catch (error) {
    if (cancelled) return;

    console.error(
      "Promotion data loading error:",
      error
    );

    showToast(
      error.message ||
        "Unable to load promotion data.",
      "error"
    );
  } finally {
    if (!cancelled) {
      setLoading(false);
    }
  }
}

loadPromotionData();

return () => {
  cancelled = true;
};


}, [showToast]);

/*

* ---
* CLASS HELPERS
* ---

*/

const getClassById = (classId) => {
if (!classId) return null;


return (
  classes.find(
    (classItem) => classItem._id === classId
  ) || null
);


};

const getNextClass = (classId) => {
  console.log("=================================");
  console.log("PROMOTION DEBUG - getNextClass");
  console.log("Selected class ID:", classId);
  console.log("All classes:", classes);

  if (!classId) {
    console.log("❌ No current class selected.");
    return null;
  }

  const selectedClass = getClassById(classId);

  console.log("Selected class object:", selectedClass);

  if (!selectedClass) {
    console.log("❌ Selected class was not found.");
    return null;
  }

  const rawClassName = selectedClass.name || "";
  const normalizedCurrentName =
    normalizeClassName(rawClassName);

  console.log("Raw current class:", rawClassName);
  console.log(
    "Normalized current class:",
    normalizedCurrentName
  );

  const nextClassName =
    CLASS_PROGRESSION[normalizedCurrentName];

  console.log(
    "Expected normalized next class:",
    nextClassName
  );

  if (!nextClassName) {
    console.log(
      "❌ This class has no promotion mapping."
    );

    return null;
  }

  const destination = classes.find((classItem) => {
    const rawDestinationName =
      classItem.name || "";

    const normalizedDestinationName =
      normalizeClassName(rawDestinationName);

    console.log(
      "Comparing:",
      normalizedDestinationName,
      "with:",
      nextClassName
    );

    return (
      normalizedDestinationName ===
      nextClassName
    );
  });

  console.log(
    "Final destination class:",
    destination
  );

  if (destination) {
    console.log(
      "✅ DESTINATION FOUND:",
      destination.name,
      destination._id
    );
  } else {
    console.log(
      "❌ DESTINATION CLASS NOT FOUND"
    );
  }

  console.log("=================================");

  return destination || null;
};

const destinationClass = useMemo(() => {
return currentClass
? getNextClass(currentClass)
: null;
}, [currentClass, classes]);

/*

* ---
* FILTERED STUDENTS
* ---

*/

const filteredStudents = useMemo(() => {
const searchValue = search.trim().toLowerCase();


return students.filter((student) => {
  if (student.studentType !== "SCHOOL_STUDENT") {
    return false;
  }

  if (student.status !== "ACTIVE") {
    return false;
  }

  const studentClassId =
    getClassIdFromStudent(student);

  if (
    currentClass &&
    studentClassId !== currentClass
  ) {
    return false;
  }

  if (!searchValue) {
    return true;
  }

  const fullName =
    student.fullName?.toLowerCase() || "";

  const studentId =
    student.studentId?.toLowerCase() || "";

  return (
    fullName.includes(searchValue) ||
    studentId.includes(searchValue)
  );
});


}, [students, currentClass, search]);

const allVisibleSelected =
filteredStudents.length > 0 &&
filteredStudents.every((student) =>
selectedStudents.includes(student._id)
);

/*

* ---
* SELECTION
* ---

*/

const toggleStudent = (studentId) => {
setSelectedStudents((previous) => {
const exists = previous.includes(studentId);


  const updated = exists
    ? previous.filter((id) => id !== studentId)
    : [...previous, studentId];

  setStats((currentStats) => ({
    ...currentStats,
    selectedStudents: updated.length,
  }));

  return updated;
});


};

const selectAllVisible = () => {
const visibleIds = filteredStudents.map(
(student) => student._id
);


setSelectedStudents((previous) => {
  const merged = Array.from(
    new Set([...previous, ...visibleIds])
  );

  setStats((currentStats) => ({
    ...currentStats,
    selectedStudents: merged.length,
  }));

  return merged;
});


};

const clearSelection = () => {
setSelectedStudents([]);


setStats((currentStats) => ({
  ...currentStats,
  selectedStudents: 0,
}));


};

const handleCurrentClassChange = (event) => {
setCurrentClass(event.target.value);


/*
 * Changing the current class means the previous selection
 * should no longer remain selected.
 */
setSelectedStudents([]);

setStats((currentStats) => ({
  ...currentStats,
  selectedStudents: 0,
}));

setSearch("");


};

/*

* ---
* REFRESH DATA AFTER PROMOTION
* ---
*
* This function is only called from user actions, not directly
* from the initial useEffect.
  */
  const refreshPromotionData = async () => {
  try {
  const token = localStorage.getItem("adminToken");

  if (!token) {
  window.location.assign("/admin/login");
  return;
  }

  const [studentsResponse, classesResponse] =
  await Promise.all([
  fetch(
  "/api/admin/students?category=SCHOOL_STUDENTS",
  {
  method: "GET",
  headers: {
  Authorization: `Bearer ${token}`,
  },
  cache: "no-store",
  }
  ),
  fetch(
  "/api/admin/classes?category=SCHOOL_STUDENTS",
  {
  method: "GET",
  headers: {
  Authorization: `Bearer ${token}`,
  },
  cache: "no-store",
  }
  ),
  ]);

  const studentsData = await studentsResponse.json();
  const classesData = await classesResponse.json();

  console.log(
  "PROMOTION API - Students response:",
  studentsData
);

console.log(
  "PROMOTION API - Classes response:",
  classesData
);

console.log(
  "PROMOTION API - Classes received:",
  classesData.classes
);

  if (!studentsResponse.ok || !studentsData.success) {
  throw new Error(
  studentsData.message ||
  "Unable to refresh students."
  );
  }

  if (!classesResponse.ok || !classesData.success) {
  throw new Error(
  classesData.message ||
  "Unable to refresh classes."
  );
  }

  const schoolClasses = (
  classesData.classes || []
  ).filter(
  (classItem) =>
  classItem.category === "SCHOOL_STUDENTS" &&
  classItem.isActive !== false
  );

  const schoolStudents = (
  studentsData.students || []
  ).filter(
  (student) =>
  student.studentType === "SCHOOL_STUDENT" &&
  student.status === "ACTIVE"
  );

  const representedClasses = new Set(
  schoolStudents
  .map((student) =>
  getClassIdFromStudent(student)
  )
  .filter(Boolean)
  );

  setStudents(schoolStudents);
  setClasses(schoolClasses);

  setStats({
  totalStudents: schoolStudents.length,
  eligibleStudents: schoolStudents.length,
  selectedStudents: 0,
  classesRepresented: representedClasses.size,
  });
  } catch (error) {
  console.error(
  "Promotion refresh error:",
  error
  );

  showToast(
  error.message ||
  "Unable to refresh promotion data.",
  "error"
  );
  }
  };

/*

* ---
* OPEN PROMOTION MODAL
* ---

*/

const openPromotionModal = () => {
if (!currentClass) {
showToast(
"Please select the current class.",
"warning"
);
return;
}


if (!destinationClass) {
  showToast(
    "This class is not eligible for promotion.",
    "warning"
  );
  return;
}

if (!selectedStudents.length) {
  showToast(
    "Please select at least one student.",
    "warning"
  );
  return;
}

setPromotionModal(true);


};

/*

* ---
* PROMOTE STUDENTS
* ---

*/

const handlePromotion = async () => {
if (!destinationClass) {
showToast(
"No valid destination class was found.",
"error"
);
return;
}


if (!selectedStudents.length) {
  showToast(
    "Please select at least one student.",
    "warning"
  );
  return;
}

try {
  setPromoting(true);

  const token = localStorage.getItem("adminToken");

  if (!token) {
    window.location.assign("/admin/login");
    return;
  }

  const response = await fetch(
    "/api/admin/promotion",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        studentIds: selectedStudents,
        destinationClassId: destinationClass._id,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message ||
        "Unable to promote students."
    );
  }

  setPromotionModal(false);
  setSelectedStudents([]);

  setStats((currentStats) => ({
    ...currentStats,
    selectedStudents: 0,
  }));

  showToast(
    data.message ||
      "Students promoted successfully.",
    "success"
  );

  await refreshPromotionData();
} catch (error) {
  console.error(
    "Promotion error:",
    error
  );

  showToast(
    error.message ||
      "Unable to promote students.",
    "error"
  );
} finally {
  setPromoting(false);
}


};

/*

* ---
* PROMOTION HISTORY
* ---

*/

const openHistoryModal = async () => {
setHistoryModal(true);
setHistoryLoading(true);


try {
  const token = localStorage.getItem("adminToken");

  if (!token) {
    window.location.assign("/admin/login");
    return;
  }

  const response = await fetch(
    "/api/admin/promotion",
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(
      data.message ||
        "Unable to load promotion history."
    );
  }

  setHistory(data.history || []);
} catch (error) {
  console.error(
    "Promotion history error:",
    error
  );

  showToast(
    error.message ||
      "Unable to load promotion history.",
    "error"
  );
} finally {
  setHistoryLoading(false);
}


};

/*

* ---
* LOADING SCREEN
* ---

*/

if (loading) {
return ( <AdminLayout> <div className="flex min-h-[70vh] items-center justify-center"> <div className="text-center"> <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-4 border-[#a90000]/20 border-t-[#a90000]"> <div className="h-5 w-5 rounded-full bg-[#a90000]/10" /> </div>


        <p className="mt-4 text-sm font-medium text-slate-500">
          Loading promotion data...
        </p>
      </div>
    </div>
  </AdminLayout>
);


}

/*

* ---
* MAIN PAGE
* ---

*/

return ( <AdminLayout> <div className="space-y-6">
{/* PAGE HEADER */} <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"> <div> <div className="flex items-center gap-3"> <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#a90000]/10 text-[#a90000]"> <FaGraduationCap className="text-xl" /> </div>


          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Student Promotion
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Promote active School Students to their next
              class.
            </p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={openHistoryModal}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm transition hover:border-[#a90000]/30 hover:bg-[#a90000]/5 hover:text-[#a90000]"
      >
        <FaHistory />
        Promotion History
      </button>
    </div>

    {/* STATS */}
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        icon={<FaUsers />}
        title="Total Students"
        value={stats.totalStudents}
        description="Active School Students"
      />

      <StatCard
        icon={<FaGraduationCap />}
        title="Eligible Students"
        value={stats.eligibleStudents}
        description="Available for promotion"
      />

      <StatCard
        icon={<FaCheck />}
        title="Selected Students"
        value={selectedStudents.length}
        description="Ready to promote"
      />

      <StatCard
        icon={<FaUserGraduate />}
        title="Classes"
        value={stats.classesRepresented}
        description="Classes represented"
      />
    </div>

    {/* PROMOTION SELECTION */}
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#a90000]/10 text-[#a90000]">
            <FaGraduationCap />
          </div>

          <div>
            <h2 className="font-bold text-slate-800">
              Promotion Selection
            </h2>

            <p className="text-xs text-slate-500">
              Select a current class to view students and
              their next class.
            </p>
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* CURRENT CLASS */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-900">
              Current Class
            </label>

            <div className="relative">
              <select
                value={currentClass}
                onChange={handleCurrentClassChange}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 pr-10 text-sm font-medium text-slate-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
              >
                <option value="">
                  Select class
                </option>

                {classes.map((classItem) => (
                  <option
                    key={classItem._id}
                    value={classItem._id}
                  >
                    {getClassDisplayName(classItem)}
                  </option>
                ))}
              </select>

              <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-700" />
            </div>
          </div>

          {/* SEARCH */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-900">
              Search Student
            </label>

            <div className="relative">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-700" />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search name or student ID..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-700 focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
              />
            </div>
          </div>

          {/* DESTINATION */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-900">
              Promote To
            </label>

            <div className="relative">
              <select
                value={destinationClass?._id || ""}
                disabled={
                  !currentClass ||
                  !destinationClass
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-10 text-sm font-semibold text-[#a90000] outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10 disabled:cursor-not-allowed disabled:text-slate-700"
              >
                {!destinationClass ? (
                  <option value="">
                    {currentClass
                      ? "Not eligible for promotion"
                      : "Select current class first"}
                  </option>
                ) : (
                  <option
                    value={destinationClass._id}
                  >
                    {getClassDisplayName(
                      destinationClass
                    )}
                  </option>
                )}
              </select>

              <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-700" />
            </div>
          </div>
        </div>

        {/* ACTIONS */}
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={selectAllVisible}
            disabled={!filteredStudents.length}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-[#a90000]/30 hover:bg-[#a90000]/5 hover:text-[#a90000] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaCheck />
            {allVisibleSelected
              ? "All Selected"
              : "Select All"}
          </button>

          <button
            type="button"
            onClick={clearSelection}
            disabled={!selectedStudents.length}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaTimes />
            Clear
          </button>

          <button
            type="button"
            onClick={openPromotionModal}
            disabled={
              !currentClass ||
              !destinationClass ||
              !selectedStudents.length
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8f0000] disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
          >
            <FaArrowRight />
            Promote Selected
            {selectedStudents.length > 0 &&
              ` (${selectedStudents.length})`}
          </button>
        </div>
      </div>
    </div>

    {/* STUDENT LIST */}
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-slate-800">
              Students
            </h2>

            <p className="text-xs text-slate-500">
              {currentClass
                ? `${filteredStudents.length} student${
                    filteredStudents.length === 1
                      ? ""
                      : "s"
                  } found`
                : "Select a current class to view students."}
            </p>
          </div>

          {currentClass &&
            destinationClass && (
              <div className="flex items-center gap-2 rounded-lg bg-[#a90000]/5 px-3 py-2 text-xs font-semibold text-[#a90000]">
                <span>
                  {getClassDisplayName(
                    getClassById(currentClass)
                  )}
                </span>

                <FaArrowRight className="text-[10px]" />

                <span>
                  {getClassDisplayName(
                    destinationClass
                  )}
                </span>
              </div>
            )}
        </div>
      </div>

      {!currentClass ? (
        <EmptyState message="Select a current class above to see the students who can be considered for promotion." />
      ) : !filteredStudents.length ? (
        <EmptyState message="There are no active School Students matching the selected class or search." />
      ) : (
        <>
          {/* DESKTOP TABLE */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="w-12 px-5 py-3 text-left">
                    <button
                      type="button"
                      onClick={() => {
                        if (allVisibleSelected) {
                          clearSelection();
                        } else {
                          selectAllVisible();
                        }
                      }}
                      className={`flex h-5 w-5 items-center justify-center rounded border transition ${
                        allVisibleSelected
                          ? "border-[#a90000] bg-[#a90000] text-white"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      <FaCheck className="text-[10px]" />
                    </button>
                  </th>

                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Student
                  </th>

                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Student ID
                  </th>

                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Current Class
                  </th>

                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Status
                  </th>

                  <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-wide text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((student) => {
                  const selected =
                    selectedStudents.includes(
                      student._id
                    );

                  return (
                    <tr
                      key={student._id}
                      className={`border-b border-slate-100 transition last:border-0 ${
                        selected
                          ? "bg-[#a90000]/[0.03]"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() =>
                            toggleStudent(
                              student._id
                            )
                          }
                          className={`flex h-5 w-5 items-center justify-center rounded border transition ${
                            selected
                              ? "border-[#a90000] bg-[#a90000] text-white"
                              : "border-slate-300 bg-white text-transparent"
                          }`}
                        >
                          <FaCheck className="text-[10px]" />
                        </button>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#a90000]/10 text-sm font-bold text-[#a90000]">
                            {student.fullName
                              ?.charAt(0)
                              ?.toUpperCase() || "S"}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-900">
                              {student.fullName}
                            </p>

                            <p className="text-xs text-slate-700">
                              {student.gender || "Student"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm font-medium text-slate-700">
                        {student.studentId}
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-slate-900">
                        {getClassDisplayName(
                          student.currentClass
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                          Active
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            toggleStudent(
                              student._id
                            )
                          }
                          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                            selected
                              ? "bg-[#a90000] text-white hover:bg-[#8f0000]"
                              : "border border-slate-200 bg-white text-slate-700 hover:border-[#a90000]/30 hover:text-[#a90000]"
                          }`}
                        >
                          {selected
                            ? "Selected"
                            : "Select"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS */}
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredStudents.map((student) => {
              const selected =
                selectedStudents.includes(
                  student._id
                );

              return (
                <div
                  key={student._id}
                  className={`p-4 transition ${
                    selected
                      ? "bg-[#a90000]/[0.03]"
                      : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        toggleStudent(
                          student._id
                        )
                      }
                      className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                        selected
                          ? "border-[#a90000] bg-[#a90000] text-white"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      <FaCheck className="text-[10px]" />
                    </button>

                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#a90000]/10 font-bold text-[#a90000]">
                          {student.fullName
                            ?.charAt(0)
                            ?.toUpperCase() || "S"}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {student.fullName}
                          </p>

                          <p className="mt-1 text-xs text-slate-700">
                            {student.studentId}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          toggleStudent(
                            student._id
                          )
                        }
                        className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          selected
                            ? "bg-[#a90000] text-white"
                            : "border border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        {selected
                          ? "Selected"
                          : "Select"}
                      </button>
                    </div>
                  </div>

                  <div className="ml-8 mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-700">
                        Current Class
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {getClassDisplayName(
                          student.currentClass
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg bg-emerald-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-500">
                        Status
                      </p>

                      <p className="mt-1 text-sm font-semibold text-emerald-600">
                        Active
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  </div>

  {/* PROMOTION CONFIRMATION MODAL */}
  {promotionModal && (
    <ModalShell
      title="Confirm Student Promotion"
      onClose={() =>
        promoting || setPromotionModal(false)
      }
      closeDisabled={promoting}
    >
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
          <FaExclamationTriangle className="text-2xl" />
        </div>

        <h3 className="mt-4 text-lg font-bold text-slate-800">
          Promote selected students?
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          You are about to promote{" "}
          <span className="font-bold text-slate-900">
            {selectedStudents.length} student
            {selectedStudents.length === 1
              ? ""
              : "s"}
          </span>{" "}
          from{" "}
          <span className="font-bold text-[#a90000]">
            {getClassDisplayName(
              getClassById(currentClass)
            )}
          </span>{" "}
          to{" "}
          <span className="font-bold text-[#a90000]">
            {getClassDisplayName(
              destinationClass
            )}
          </span>
          .
        </p>

        <div className="mt-5 rounded-xl border border-amber-100 bg-amber-50 p-4 text-left">
          <div className="flex gap-3">
            <FaExclamationTriangle className="mt-0.5 shrink-0 text-amber-500" />

            <p className="text-xs leading-5 text-amber-700">
              This action will update each student&apos;s current
              class and add a permanent record to their
              promotion history. Student IDs will remain
              unchanged.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() =>
              setPromotionModal(false)
            }
            disabled={promoting}
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handlePromotion}
            disabled={promoting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8f0000] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {promoting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Promoting...
              </>
            ) : (
              <>
                <FaArrowRight />
                Confirm Promotion
              </>
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  )}

  {/* PROMOTION HISTORY MODAL */}
  {historyModal && (
    <ModalShell
      title="Promotion History"
      onClose={() => setHistoryModal(false)}
      width="max-w-4xl"
    >
      {historyLoading ? (
        <div className="flex min-h-[220px] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#a90000]/20 border-t-[#a90000]" />

            <p className="mt-3 text-sm text-slate-500">
              Loading promotion history...
            </p>
          </div>
        </div>
      ) : !history.length ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            <FaHistory className="text-xl" />
          </div>

          <h3 className="mt-4 font-bold text-slate-900">
            No promotion history
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Promotion records will appear here after
            students are promoted.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                  Student
                </th>

                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                  From
                </th>

                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                  To
                </th>

                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                  Promoted By
                </th>

                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                  Date
                </th>
              </tr>
            </thead>

            <tbody>
              {history.map((record) => (
                <tr
                  key={record._id}
                  className="border-b border-slate-100 last:border-0"
                >
                  <td className="px-4 py-4">
                    <p className="font-semibold text-slate-900">
                      {record.student?.fullName ||
                        "Unknown Student"}
                    </p>

                    <p className="mt-1 text-xs text-slate-700">
                      {record.student?.studentId ||
                        "—"}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-sm font-medium text-slate-700">
                    {getClassDisplayName(
                      record.fromClass
                    ) || "—"}
                  </td>

                  <td className="px-4 py-4">
                    <span className="inline-flex items-center gap-2 rounded-lg bg-[#a90000]/5 px-3 py-2 text-sm font-semibold text-[#a90000]">
                      <FaArrowRight className="text-[10px]" />
                      {getClassDisplayName(
                        record.toClass
                      ) || "—"}
                    </span>
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-700">
                    {record.promotedBy?.fullName ||
                      "—"}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-500">
                    {record.promotedAt
                      ? new Date(
                          record.promotedAt
                        ).toLocaleDateString(
                          "en-NG",
                          {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          }
                        )
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  )}
</AdminLayout>

);
}
