import AdminLayout from "@/components/admin/AdminLayout";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import QuestionEditor from "@/components/question-bank/QuestionEditor";

export default function CreateSchoolStudentQuestionPage() {
  return (
    <AdminPermissionGuard permission="questions">
      <AdminLayout>
        <QuestionEditor category="SCHOOL_STUDENTS" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}