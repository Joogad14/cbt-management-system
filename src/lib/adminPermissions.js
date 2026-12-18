const ADMIN_PERMISSIONS = {
  SUPER_ADMIN: [
    "dashboard",
    "students",
    "teachers",
    "classes",
    "subjects",
    "questions",
    "examinations",
    "securityCodes",
    "results",
    "administrators",
    "settings",
  ],

  EXAMINATION_ADMIN: [
    "dashboard",
    "students",
    "teachers",
    "classes",
    "examinations",
    "securityCodes",
    "results",
  ],

  CONTENT_ADMIN: [
    "dashboard",
    "subjects",
    "questions",
  ],
};

export function hasPermission(
  role,
  permission
) {
  return (
    ADMIN_PERMISSIONS[role]?.includes(
      permission
    ) || false
  );
}

export default ADMIN_PERMISSIONS;