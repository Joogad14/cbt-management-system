"use client";

import SubjectsPage from "@/components/admin/SubjectsPage";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";

export default function SchoolStudentsSubjectsPage() {
  return (
    <AdminPermissionGuard permission="subjects">
      <SubjectsPage category="SCHOOL_STUDENTS" />
    </AdminPermissionGuard>
  );
}