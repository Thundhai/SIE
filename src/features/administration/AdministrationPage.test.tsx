import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../../auth/AuthContext';
import type { AuthContextValue } from '../../auth/types';
import { ApiError } from '../../services/api/errors';
import { AdministrationPage } from './AdministrationPage';

vi.mock('../../services/api/organizations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/api/organizations')>()),
  getOrganization: vi.fn(),
}));
vi.mock('../../services/api/invitations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/api/invitations')>()),
  listInvitations: vi.fn(),
  createInvitation: vi.fn(),
}));
vi.mock('../../services/api/administration', () => ({
  listSites: vi.fn(),
  createSite: vi.fn(),
  listMembers: vi.fn(),
  listActiveGoverningStandards: vi.fn(),
  listApiClients: vi.fn(),
}));

import { getOrganization } from '../../services/api/organizations';
import { createSite, listActiveGoverningStandards, listApiClients, listMembers, listSites } from '../../services/api/administration';
import { createInvitation, listInvitations } from '../../services/api/invitations';

const ORGANIZATION = { id: 'org-1', name: 'Test Org', industry: 'manufacturing', country: 'US', status: 'active' };

function renderWithAuth(permissions: string[]) {
  const value: AuthContextValue = {
    isAuthenticated: true,
    isDevIdentity: true,
    user: { id: 'u1', name: 'Test User', email: 'u@example.com' },
    organization: { id: 'org-1', name: 'Test Org' },
    memberships: [],
    permissions,
    hasPermission: (permission) => permissions.includes(permission),
  };
  return render(
    <AuthContext.Provider value={value}>
      <AdministrationPage />
    </AuthContext.Provider>,
  );
}

describe('AdministrationPage', () => {
  beforeEach(() => {
    vi.mocked(listInvitations).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it('shows the Organization section for any organization member, regardless of other permissions', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listSites).mockRejectedValue(new Error('should not be called'));
    vi.mocked(listMembers).mockRejectedValue(new Error('should not be called'));
    vi.mocked(listActiveGoverningStandards).mockRejectedValue(new Error('should not be called'));
    vi.mocked(listApiClients).mockRejectedValue(new Error('should not be called'));

    renderWithAuth([]); // no admin-section permissions at all

    await waitFor(() => expect(screen.getByText('Test Org')).toBeInTheDocument());
    // None of the gated sections' own fetches ever fired.
    expect(listSites).not.toHaveBeenCalled();
    expect(listMembers).not.toHaveBeenCalled();
    expect(listActiveGoverningStandards).not.toHaveBeenCalled();
    expect(listApiClients).not.toHaveBeenCalled();
  });

  it('shows only the sections the signed-in account actually has permission for', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listMembers).mockResolvedValue([{ id: 'm1', user_id: 'user-1', organization_id: 'org-1', role: 'VIEWER', status: 'ACTIVE' }]);

    // Has users:read (sees Members) but not site:read/standards:read/users:manage.
    renderWithAuth(['organization:read', 'users:read']);

    await waitFor(() => expect(screen.getByText('user-1')).toBeInTheDocument());
    expect(screen.queryByText('Sites')).not.toBeInTheDocument();
    expect(screen.queryByText('Governing standards')).not.toBeInTheDocument();
    expect(screen.queryByText('API clients')).not.toBeInTheDocument();
    expect(listSites).not.toHaveBeenCalled();
    expect(listActiveGoverningStandards).not.toHaveBeenCalled();
    expect(listApiClients).not.toHaveBeenCalled();
  });

  it('a failure in one section does not blank out a different, independently-successful section (the defect this milestone fixes)', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listSites).mockRejectedValue(new Error('Service unavailable'));
    vi.mocked(listMembers).mockResolvedValue([{ id: 'm1', user_id: 'user-1', organization_id: 'org-1', role: 'VIEWER', status: 'ACTIVE' }]);
    vi.mocked(listActiveGoverningStandards).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(listApiClients).mockResolvedValue([]);

    renderWithAuth(['organization:read', 'site:read', 'users:read', 'standards:read', 'users:manage']);

    await waitFor(() => expect(screen.getByText('Service unavailable')).toBeInTheDocument());
    // Members (a different section) still rendered its real data,
    // unaffected by Sites' own failure.
    expect(screen.getByText('user-1')).toBeInTheDocument();
    expect(screen.getByText('No governing standards selected')).toBeInTheDocument();
    expect(screen.getByText('No API clients')).toBeInTheDocument();
  });

  it('shows API clients only with users:manage — not a separate "read" permission (matches the actual backend route)', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listApiClients).mockResolvedValue([
      { id: 'c1', organization_id: 'org-1', name: 'Ingestion Bot', client_id: 'client-1', secret_prefix: 'sk_', scopes: ['safety_data:write'], status: 'ACTIVE', created_at: '2026-01-01T00:00:00Z', last_used_at: null, rotated_at: null, revoked_at: null, expires_at: null },
    ]);

    renderWithAuth(['organization:read', 'users:manage']);

    await waitFor(() => expect(screen.getByText('Ingestion Bot')).toBeInTheDocument());
  });

  it('every section eventually renders together when the account has every relevant permission', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listSites).mockResolvedValue([{ id: 's1', organization_id: 'org-1', name: 'Main Plant', location: null, country: null, status: 'active', created_at: '', updated_at: '' }]);
    vi.mocked(listMembers).mockResolvedValue([]);
    vi.mocked(listActiveGoverningStandards).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(listApiClients).mockResolvedValue([]);

    renderWithAuth(['organization:read', 'site:read', 'users:read', 'standards:read', 'users:manage']);

    await waitFor(() => expect(screen.getByText('Main Plant')).toBeInTheDocument());
    expect(screen.getByText('Sites')).toBeInTheDocument();
    expect(screen.getByText('Users & membership')).toBeInTheDocument();
    expect(screen.getByText('Governing standards')).toBeInTheDocument();
    expect(screen.getByText('API clients')).toBeInTheDocument();
  });

  it('shows Add user and hides copy-a-link invitations by default', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listApiClients).mockResolvedValue([]);
    renderWithAuth(['users:manage']);

    expect(await screen.findByText('Add user')).toBeInTheDocument();
    expect(screen.queryByText('Invitations')).not.toBeInTheDocument();
    expect(listInvitations).not.toHaveBeenCalled();
  });

  it('remounts the invitations section when the organization changes, so a one-time link never carries over', async () => {
    vi.stubEnv('VITE_INVITATIONS_ENABLED', 'true');
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listApiClients).mockResolvedValue([]);
    vi.mocked(createInvitation).mockResolvedValue({
      invitation: {
        id: 'inv-1', organization_id: 'org-1', email: 'new@example.com', role: 'VIEWER', status: 'PENDING',
        created_at: '2026-11-02T00:00:00Z', expires_at: '2026-11-05T00:00:00Z', created_by_user_id: 'u1',
        registration_started_at: null, verified_at: null, accepted_at: null, revoked_at: null,
        accepted_user_id: null, issue_count: 1,
      },
      code: 'sie_link_ORG1-ONLY',
    });
    const { rerender } = renderWithAuth(['users:manage']);
    const inviteForm = await screen.findByRole('form', { name: 'Invite a person' });
    await userEvent.type(within(inviteForm).getByLabelText('Email'), 'new@example.com');
    await userEvent.click(within(inviteForm).getByRole('button', { name: 'Invite' }));
    expect((await screen.findByTestId('invitation-link')).textContent).toContain('sie_link_ORG1-ONLY');

    const value: AuthContextValue = {
      isAuthenticated: true,
      isDevIdentity: true,
      user: { id: 'u1', name: 'Test User', email: 'u@example.com' },
      organization: { id: 'org-2', name: 'Other Org' },
      memberships: [],
      permissions: ['users:manage'],
      hasPermission: (permission) => permission === 'users:manage',
    };
    rerender(
      <AuthContext.Provider value={value}>
        <AdministrationPage />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(listInvitations).toHaveBeenCalledWith('org-2', expect.anything()));
    expect(screen.queryByTestId('invitation-link')).not.toBeInTheDocument();
  });

  it('shows members by name, email and readable role, and never by id when there is a name', async () => {
    vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
    vi.mocked(listMembers).mockResolvedValue([
      { id: 'm1', user_id: 'user-1', user_name: 'Ada Obi', user_email: 'ada@example.com', organization_id: 'org-1', role: 'HSE_MANAGER', status: 'ACTIVE' },
    ]);
    renderWithAuth(['users:read']);

    expect(await screen.findByText('Ada Obi')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('HSE manager')).toBeInTheDocument();
    expect(screen.queryByText('user-1')).not.toBeInTheDocument();
  });

  describe('adding a site', () => {
    const SITE = { id: 's9', organization_id: 'org-1', name: 'North Yard', location: 'Leeds', country: null, status: 'active' };

    it('sends the trimmed details, then shows the site in the list and clears the form', async () => {
      vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
      vi.mocked(listSites).mockResolvedValue([]);
      vi.mocked(createSite).mockResolvedValue(SITE);
      renderWithAuth(['site:read', 'site:manage']);

      expect(await screen.findByText('No sites registered')).toBeInTheDocument();
      const form = within(screen.getByRole('form', { name: 'Add a site' }));
      expect(form.getByRole('button', { name: 'Add site' })).toBeDisabled();
      await userEvent.type(form.getByLabelText('New site name'), '  North Yard ');
      await userEvent.type(form.getByLabelText('Location (optional)'), 'Leeds');
      await userEvent.click(form.getByRole('button', { name: 'Add site' }));

      expect(await screen.findByRole('cell', { name: 'North Yard' })).toBeInTheDocument();
      expect(createSite).toHaveBeenCalledWith('org-1', { name: 'North Yard', location: 'Leeds' });
      expect(screen.getByRole('status')).toHaveTextContent('North Yard was added');
      expect(form.getByLabelText('New site name')).toHaveValue('');
    });

    it('explains a refusal and keeps what was typed', async () => {
      vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
      vi.mocked(listSites).mockResolvedValue([SITE]);
      vi.mocked(createSite).mockRejectedValue(
        new ApiError('This organization already has a site called "North Yard".', { status: 409, code: 'SITE_NAME_TAKEN' }),
      );
      renderWithAuth(['site:read', 'site:manage']);

      const name = await screen.findByLabelText('New site name');
      await userEvent.type(name, 'North Yard');
      await userEvent.click(screen.getByRole('button', { name: 'Add site' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('already has a site called');
      expect(name).toHaveValue('North Yard');
      expect(screen.getAllByRole('cell', { name: 'North Yard' })).toHaveLength(1);
    });

    it('is not offered to someone who may only see sites', async () => {
      vi.mocked(getOrganization).mockResolvedValue(ORGANIZATION);
      vi.mocked(listSites).mockResolvedValue([SITE]);
      renderWithAuth(['site:read']);

      expect(await screen.findByText('North Yard')).toBeInTheDocument();
      expect(screen.queryByRole('form', { name: 'Add a site' })).not.toBeInTheDocument();
    });
  });
});
