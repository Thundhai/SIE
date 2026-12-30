import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/api/errors';
import { AuthProviderStub } from '../../test/authTestUtils';
import { RiskAssessmentsPage } from './RiskAssessmentsPage';

vi.mock('../../services/api/riskAssessments', () => ({
  listRiskAssessments: vi.fn(),
  createRiskAssessment: vi.fn(),
}));
vi.mock('../../services/api/sites', () => ({
  listSites: vi.fn(),
}));

import { createRiskAssessment, listRiskAssessments } from '../../services/api/riskAssessments';
import { listSites } from '../../services/api/sites';

vi.mocked(listSites).mockResolvedValue([]);

const ORGANIZATION = { id: 'org-1', name: 'Acme' };

function renderPage() {
  return render(
    <AuthProviderStub value={{ isAuthenticated: true, organization: ORGANIZATION }}>
      <MemoryRouter initialEntries={['/risk-assessments']}>
        <RiskAssessmentsPage />
      </MemoryRouter>
    </AuthProviderStub>,
  );
}

const ONE_ASSESSMENT = {
  id: 'a1b2c3d4-0000-0000-0000-000000000001',
  organization_id: 'org-1',
  scope: 'ORGANIZATION',
  site_id: null,
  title: 'Q3 Enterprise Assessment',
  reference: 'RA-2026-001',
  assessment_type: 'BASELINE',
  status: 'APPROVED',
  lineage_id: 'lineage-1',
  version: 1,
  supersedes_id: null,
  assessment_date: '2026-06-01T00:00:00Z',
  as_of: '2026-06-01T00:00:00Z',
  window_days: 90,
  assessor_user_id: null,
  methodology_version: 'v1',
  submitted_at: null,
  submitted_by_user_id: null,
  approved_at: null,
  approved_by_user_id: null,
  created_by_user_id: null,
  created_by_api_client_id: null,
  created_at: '2026-06-01T00:00:00Z',
  updated_at: '2026-06-01T00:00:00Z',
};

describe('RiskAssessmentsPage', () => {
  it('shows a loading state, then real risk assessments, with no raw UUID shown as a label', async () => {
    vi.mocked(listRiskAssessments).mockResolvedValue({ items: [ONE_ASSESSMENT], total: 1, page: 1, page_size: 10 });

    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading risk assessments…');

    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
    expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Approved')).toBeInTheDocument();
    expect(screen.queryByText(ONE_ASSESSMENT.id)).not.toBeInTheDocument();
  });

  it('shows an empty state for a real, successful query with zero results', async () => {
    vi.mocked(listRiskAssessments).mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10 });

    renderPage();
    await waitFor(() => expect(screen.getByText('No risk assessments yet')).toBeInTheDocument());
  });

  it('shows a calm access-denied state on a 403', async () => {
    vi.mocked(listRiskAssessments).mockRejectedValue(
      new ApiError('Missing risk_assessment:read permission in the requested organization.', { status: 403 }),
    );

    renderPage();
    await waitFor(() => expect(screen.getByText("You don't have permission to view this")).toBeInTheDocument());
  });

  it('shows an error state on API failure, with a working retry', async () => {
    vi.mocked(listRiskAssessments).mockRejectedValueOnce(new ApiError('Could not reach the SIE API.', { status: 0 }));

    renderPage();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not reach the SIE API.'));

    vi.mocked(listRiskAssessments).mockResolvedValueOnce({ items: [ONE_ASSESSMENT], total: 1, page: 1, page_size: 10 });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
  });

  it('shows the no-organization empty state when no identity is resolved', () => {
    render(
      <AuthProviderStub>
        <MemoryRouter>
          <RiskAssessmentsPage />
        </MemoryRouter>
      </AuthProviderStub>,
    );
    expect(screen.getByText('No organization context available')).toBeInTheDocument();
  });

  it('re-queries with the real status/scope filters the backend supports', async () => {
    vi.mocked(listRiskAssessments).mockResolvedValue({ items: [ONE_ASSESSMENT], total: 1, page: 1, page_size: 10 });

    renderPage();
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'APPROVED');
    await waitFor(() =>
      expect(listRiskAssessments).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'APPROVED', scope: undefined, siteId: undefined }),
      ),
    );

    await userEvent.selectOptions(screen.getByLabelText('Scope'), 'SITE');
    await waitFor(() =>
      expect(listRiskAssessments).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'APPROVED', scope: 'SITE' })),
    );
  });

  it('never renders a raw assessment id as a table cell — reference/title only', async () => {
    vi.mocked(listRiskAssessments).mockResolvedValue({ items: [ONE_ASSESSMENT], total: 1, page: 1, page_size: 10 });

    renderPage();
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
    expect(screen.queryByText(ONE_ASSESSMENT.id)).not.toBeInTheDocument();
    expect(screen.queryByText(ONE_ASSESSMENT.lineage_id)).not.toBeInTheDocument();
    expect(screen.getByText('RA-2026-001')).toBeInTheDocument();
  });

  describe('starting an assessment', () => {
    function renderWith(permissions: string[]) {
      vi.mocked(listRiskAssessments).mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10 });
      vi.mocked(listSites).mockResolvedValue([
        { id: 'site-1', name: 'North Yard', location: null, country: null, status: 'active', organization_id: 'org-1' },
      ]);
      return render(
        <AuthProviderStub
          value={{ isAuthenticated: true, organization: ORGANIZATION, hasPermission: (p: string) => permissions.includes(p) }}
        >
          <MemoryRouter initialEntries={['/risk-assessments']}>
            <Routes>
              <Route path="/risk-assessments" element={<RiskAssessmentsPage />} />
              <Route path="/risk-assessments/:id" element={<p>Assessment page</p>} />
            </Routes>
          </MemoryRouter>
        </AuthProviderStub>,
      );
    }

    it('is only offered to someone who may write assessments', async () => {
      renderWith(['risk_assessment:read']);
      expect(await screen.findByText('No risk assessments yet')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'New risk assessment' })).not.toBeInTheDocument();
    });

    it('asks for what is missing, then creates a draft for the chosen site and opens it', async () => {
      vi.mocked(createRiskAssessment).mockResolvedValue({ ...ONE_ASSESSMENT, status: 'DRAFT', findings: [] });
      renderWith(['risk_assessment:write']);
      await screen.findByText('No risk assessments yet');
      await userEvent.click(screen.getByRole('button', { name: 'New risk assessment' }));
      const drawer = within(screen.getByRole('dialog'));

      await userEvent.click(drawer.getByRole('button', { name: 'Create draft' }));
      expect(drawer.getByText('Give the assessment a title.')).toBeInTheDocument();
      expect(createRiskAssessment).not.toHaveBeenCalled();

      await userEvent.type(drawer.getByLabelText('What are you assessing?'), ' Roof repairs ');
      await userEvent.selectOptions(drawer.getByLabelText('Why are you doing it?'), 'TARGETED');
      await userEvent.selectOptions(drawer.getByLabelText('Where does it apply?'), 'site-1');
      await userEvent.click(drawer.getByRole('button', { name: 'Create draft' }));

      expect(await screen.findByText('Assessment page')).toBeInTheDocument();
      expect(createRiskAssessment).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ scope: 'SITE', site_id: 'site-1', title: 'Roof repairs', assessment_type: 'TARGETED', assessment_date: expect.stringMatching(/^\d{4}-\d\d-\d\dT12:00:00Z$/) }),
        expect.any(String),
      );
    });

    it('keeps the form and reuses the same key when a failed send is retried', async () => {
      vi.mocked(createRiskAssessment).mockReset();
      vi.mocked(createRiskAssessment).mockRejectedValue(new Error('Service unavailable'));
      renderWith(['risk_assessment:write']);
      await screen.findByText('No risk assessments yet');
      await userEvent.click(screen.getByRole('button', { name: 'New risk assessment' }));
      const drawer = within(screen.getByRole('dialog'));
      await userEvent.type(drawer.getByLabelText('What are you assessing?'), 'Roof');
      await userEvent.selectOptions(drawer.getByLabelText('Why are you doing it?'), 'BASELINE');
      await userEvent.click(drawer.getByRole('button', { name: 'Create draft' }));
      expect(await drawer.findByRole('alert')).toHaveTextContent('Service unavailable');
      await userEvent.click(drawer.getByRole('button', { name: 'Create draft' }));
      await waitFor(() => expect(createRiskAssessment).toHaveBeenCalledTimes(2));

      const [first, second] = vi.mocked(createRiskAssessment).mock.calls;
      expect(first[1]).toMatchObject({ scope: 'ORGANIZATION' });
      expect(first[1]).not.toHaveProperty('site_id');
      expect(second[2]).toBe(first[2]);
      expect(drawer.getByLabelText('What are you assessing?')).toHaveValue('Roof');
    });
  });
});
