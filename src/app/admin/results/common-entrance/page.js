
"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ResultsAndReports from "@/components/results/ResultsAndReports";
import AdminLayout from "@/components/admin/AdminLayout";

export default function CommonEntranceResultsPage() {
  return (
    <AdminPermissionGuard permission="results">
      <AdminLayout>
        <ResultsAndReports
          role="admin"
          category="COMMON_ENTRANCE"
          apiBase="/api/admin/results"
        />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}
