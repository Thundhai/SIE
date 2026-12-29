/** Readable names for `app/services/permissions.py::OrganizationRole`. */
const ROLE_LABELS: Record<string, string> = {
  ORG_ADMIN: 'Organization administrator',
  HSE_MANAGER: 'HSE manager',
  HSE_ANALYST: 'HSE analyst',
  HSE_USER: 'HSE user',
  VIEWER: 'Viewer',
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}
