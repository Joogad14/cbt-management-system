"use client";

import AdminLayout from "@/components/admin/AdminLayout"
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ExaminationManagement from "@/components/examinations/ExaminationManagement";

export default function SchoolStudentsExaminationsPage () {
    return (
    <AdminPermissionGuard permission="questions">
        <AdminLayout>
       <ExaminationManagement category="SCHOOL_STUDENTS" />
       </AdminLayout>
  </AdminPermissionGuard>
  );
}

