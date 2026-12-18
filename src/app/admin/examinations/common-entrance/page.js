"use client";

import AdminLayout from "@/components/admin/AdminLayout"
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ExaminationManagement from "@/components/examinations/ExaminationManagement";

export default function CommonEntranceExaminationsPage () {
    return (
    <AdminPermissionGuard permission="questions">
        <AdminLayout>
            <ExaminationManagement category="COMMON_ENTRANCE" />
          </AdminLayout>
  </AdminPermissionGuard>
  );
}

