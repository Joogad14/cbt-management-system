import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import QuestionImportPage from "@/components/question-bank/QuestionImportPage";
import AdminLayout from "@/components/admin/AdminLayout";

export default function ImportSchoolStudentQuestionsPage() {
  return (
    <AdminPermissionGuard permission="questions">
      <AdminLayout>
        <QuestionImportPage category="SCHOOL_STUDENTS" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}


