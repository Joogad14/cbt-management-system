import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import EditQuestionPage from "@/components/question-bank/EditQuestionPage";
import AdminLayout from "@/components/admin/AdminLayout";

export default function Page() {
  return (
    <AdminPermissionGuard permission="questions">
        <AdminLayout>
           <EditQuestionPage category="SCHOOL_STUDENTS" />
           </AdminLayout>
    </AdminPermissionGuard>
  );
}


