"use client";

import ClassesPage from "@/components/admin/ClassesPage";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";

export default function SchoolStudentsClassesPage() {
  return (
    <AdminPermissionGuard permission="classes">
      <ClassesPage category="SCHOOL_STUDENTS" />
    </AdminPermissionGuard>
  );
}