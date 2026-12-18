
"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ExaminationEditor from "@/components/examinations/ExaminationEditor";

export default function CreateSchoolStudentsExaminationPage() {
  return (
    <AdminPermissionGuard permission="questions">
        <AdminLayout>
      <ExaminationEditor category="SCHOOL_STUDENTS" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}
