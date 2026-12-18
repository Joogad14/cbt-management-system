"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import StudentsPage from "@/components/admin/SchoolStudentsPage";

export default function SchoolStudents() {
  return (
    <AdminPermissionGuard permission="students">
      <StudentsPage category="SCHOOL_STUDENTS" />
    </AdminPermissionGuard>
  );
}