/**
 * Organizations/membership service — thin typed wrappers around the real
 * backend endpoints (`backend/app/api/v1/organizations.py`,
 * `backend/app/api/v1/memberships.py`). Response shapes mirror
 * `OrganizationRead`/`OrganizationMembershipRead` field-for-field —
 * nothing here is invented.
 */
import { apiRequest } from './client';

export interface Organization {
  id: string;
  name: string;
  industry: string | null;
  country: string | null;
  status: string;
}

export interface OrganizationMembership {
  id: string;
  user_id: string;
  /** Absent only while an older backend is still deployed. */
  user_name?: string;
  user_email?: string;
  organization_id: string;
  role: string;
  status: string;
}

export function getOrganization(organizationId: string, signal?: AbortSignal): Promise<Organization> {
  return apiRequest<Organization>(`/organizations/${organizationId}`, { signal });
}

export function getMembership(
  organizationId: string,
  userId: string,
  signal?: AbortSignal,
): Promise<OrganizationMembership> {
  return apiRequest<OrganizationMembership>(`/organizations/${organizationId}/members/${userId}`, { signal });
}

/** Every member of the organization, with name and email. Requires
 * `users:read`. The API caps a page at 500, so continue to a short page. */
export async function listMembers(organizationId: string, signal?: AbortSignal): Promise<OrganizationMembership[]> {
  const pageSize = 500;
  const members: OrganizationMembership[] = [];
  for (let skip = 0; ; skip += pageSize) {
    if (signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');
    const page = await apiRequest<OrganizationMembership[]>(`/organizations/${organizationId}/members`, {
      query: { skip, limit: pageSize },
      signal,
    });
    members.push(...page);
    if (page.length < pageSize) return members;
  }
}

/** A name to show for a member; the id only when there is no name. */
export function memberName(member: OrganizationMembership): string {
  return member.user_name || member.user_email || member.user_id;
}
