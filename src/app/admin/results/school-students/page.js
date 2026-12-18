
"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ResultsAndReports from "@/components/results/ResultsAndReports";
import AdminLayout from "@/components/admin/AdminLayout";

export default function SchoolStudentsResultsPage() {
  return (
    <AdminPermissionGuard permission="results">
        <AdminLayout>
      <ResultsAndReports
        role="admin"
        category="SCHOOL_STUDENTS"
        apiBase="/api/admin/results"
      />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}
