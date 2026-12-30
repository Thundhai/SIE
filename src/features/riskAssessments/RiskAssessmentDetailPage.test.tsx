import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/api/errors';
import { AuthProviderStub } from '../../test/authTestUtils';
import { RiskAssessmentDetailPage } from './RiskAssessmentDetailPage';

vi.mock('../../services/api/riskAssessments', () => ({
  getRiskAssessment: vi.fn(),
  getRiskAssessmentReport: vi.fn(),
  listFindingActions: vi.fn(),
  listRiskAreas: vi.fn(),
  createFinding: vi.fn(),
  updateFinding: vi.fn(),
  createControl: vi.fn(),
  progressRiskAssessment: vi.fn(),
}));

vi.mock('../../services/api/sites', () => ({ listSites: vi.fn() }));

import { listSites } from '../../services/api/sites';
import {
  createControl,
  createFinding,
  getRiskAssessment,
  getRiskAssessmentReport,
  listFindingActions,
  listRiskAreas,
  progressRiskAssessment,
  updateFinding,
} from '../../services/api/riskAssessments';
import type { RiskAssessmentDetail, RiskAssessmentReport } from '../../services/api/riskAssessments';

const ORGANIZATION = { id: 'org-1', name: 'Acme' };
const ASSESSMENT_ID = 'a1b2c3d4-0000-0000-0000-000000000001';
const FINDING_ID = 'f1f1f1f1-0000-0000-0000-000000000001';
const CONTROL_ID = 'c1c1c1c1-0000-0000-0000-000000000001';

function renderPage(id: string = ASSESSMENT_ID, authValue: Record<string, unknown> = {}) {
  return render(
    <AuthProviderStub value={{ isAuthenticated: true, organization: ORGANIZATION, hasPermission: () => true, ...authValue }}>
      <MemoryRouter initialEntries={[`/risk-assessments/${id}`]}>
        <Routes>
          <Route path="/risk-assessments/:assessmentId" element={<RiskAssessmentDetailPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProviderStub>,
  );
}

const DETAIL: RiskAssessmentDetail = {
  id: ASSESSMENT_ID,
  organization_id: 'org-1',
  scope: 'ORGANIZATION',
  site_id: null,
  title: 'Q3 Enterprise Assessment',
  reference: 'RA-2026-001',
  assessment_type: 'BASELINE',
  status: 'DRAFT',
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
  updated_at: '2026-06-03T00:00:00Z',
  findings: [
    {
      id: FINDING_ID,
      assessment_id: ASSESSMENT_ID,
      risk_area: {
        concept_id: 'concept-1',
        concept_key: 'VEHICLE_INCIDENT',
        label: 'Vehicle Incident',
        layer: 'GLOBAL',
        parent_domain: null,
        ontology_version: 1,
        scope: 'GLOBAL',
      },
      title: 'Reversing near miss at loading dock',
      description: 'A vehicle reversed without a spotter present.',
      system_analysis_summary: null,
      assessor_notes: null,
      source: 'MANUAL',
      originating_calculation_version: null,
      occurrence_period_start: null,
      occurrence_period_end: null,
      status: 'OPEN',
      candidate_status: null,
      candidate_generated_at: null,
      likelihood: 3,
      consequence: 3,
      inherent_risk_score: 9,
      inherent_risk_classification: 'MODERATE',
      residual_likelihood: null,
      residual_consequence: null,
      residual_risk_score: null,
      residual_risk_classification: null,
      inherent_risk_methodology_version: 'v1',
      residual_risk_methodology_version: null,
      linked_action_id: null,
      controls: [
        {
          id: CONTROL_ID,
          finding_id: FINDING_ID,
          description: 'Reversing spotter procedure',
          control_type: 'ADMINISTRATIVE',
          status: 'IN_PLACE',
          owner_user_id: null,
          reference: null,
          effectiveness: 'NOT_ASSESSED',
          effectiveness_rationale: null,
          assessed_at: null,
          assessed_by_user_id: null,
          evidence: [],
          created_at: '2026-06-01T00:00:00Z',
          updated_at: '2026-06-01T00:00:00Z',
        },
      ],
      evidence: [
        {
          id: 'ev-1',
          evidence_type: 'EVENT',
          reference_id: 'event-1',
          reference_label: null,
          created_at: '2026-06-01T00:00:00Z',
        },
      ],
      created_at: '2026-06-01T00:00:00Z',
      updated_at: '2026-06-01T00:00:00Z',
    },
  ],
};

const REPORT: RiskAssessmentReport = {
  id: ASSESSMENT_ID,
  organization_id: 'org-1',
  site_id: null,
  reference: 'RA-2026-001',
  title: 'Q3 Enterprise Assessment',
  assessment_type: 'BASELINE',
  assessment_date: '2026-06-01T00:00:00Z',
  as_of: '2026-06-01T00:00:00Z',
  methodology_version: 'v1',
  status: 'DRAFT',
  version: 1,
  lineage_id: 'lineage-1',
  supersedes_id: null,
  assessment_summary: {
    finding_count: 1,
    findings_by_status: { OPEN: 1 },
    findings_by_candidate_status: {},
    unrated_finding_count: 0,
    linked_action_count: 0,
    action_status_counts: {},
  },
  risk_distribution: {
    inherent: { critical: 0, high: 0, moderate: 1, low: 0, unrated: 0 },
    residual: { critical: 0, high: 0, moderate: 0, low: 0, unrated: 1 },
  },
  risk_areas: [],
  action_response_summary: {
    findings_with_no_response_action: 1,
    findings_with_one_response_action: 0,
    findings_with_multiple_response_actions: 0,
    total_response_actions: 0,
    completed_response_actions: 0,
    cancelled_response_actions: 0,
    outstanding_response_actions: 0,
    overdue_response_actions: 0,
    computed_at: '2026-06-03T00:00:00Z',
  },
  evidence_coverage: {
    total_findings: 1,
    findings_with_event_evidence: 1,
    findings_with_knowledge_evidence: 0,
    findings_with_action_evidence: 0,
    findings_with_intelligence_evidence: 0,
    findings_with_multiple_evidence_types: 0,
    findings_with_no_evidence: 0,
  },
  control_effectiveness: {
    total_controls: 1,
    implementation_status_counts: { IN_PLACE: 1 },
    effectiveness_rating_counts: { NOT_ASSESSED: 1 },
    findings_with_no_controls: 0,
    findings_with_controls_but_no_effectiveness_assessment: 1,
    findings_with_ineffective_or_partially_effective_controls: 0,
    assessed_controls_with_evidence: 0,
    assessed_controls_without_evidence: 1,
  },
  readiness: {
    status: 'NOT_READY',
    reasons: ['1 control has not yet been assessed for effectiveness.'],
    unrated_finding_count: 0,
    pending_candidate_review_count: 0,
    findings_without_evidence_count: 0,
    unresolved_high_risk_finding_count: 0,
    high_risk_findings_without_action_count: 0,
    has_no_findings: false,
  },
  generated_at: '2026-06-03T00:00:00Z',
};

describe('RiskAssessmentDetailPage', () => {
  it('shows a loading state, then the real assessment header, with no raw UUID shown as a primary label', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);

    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading risk assessment…');

    await waitFor(() => expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument());
    expect(screen.queryByText(ASSESSMENT_ID)).not.toBeInTheDocument();
    expect(screen.queryByText(FINDING_ID)).not.toBeInTheDocument();
  });

  it('Overview tab renders the real, backend-computed report — never a frontend-derived score', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);

    renderPage();
    await waitFor(() => expect(getRiskAssessmentReport).toHaveBeenCalledWith('org-1', ASSESSMENT_ID, expect.anything()));
    expect(await screen.findByText('Not ready')).toBeInTheDocument();
    expect(screen.getByText('1 control has not yet been assessed for effectiveness.')).toBeInTheDocument();
  });

  it('Findings tab shows real finding data, and expands to show its controls and evidence', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);
    vi.mocked(listFindingActions).mockResolvedValue({ items: [], total: 0 });

    renderPage();
    await waitFor(() => expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('tab', { name: /Findings/ }));
    expect(screen.getByText('Reversing near miss at loading dock')).toBeInTheDocument();
    expect(screen.getByText('Vehicle Incident')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Reversing near miss at loading dock'));
    expect(screen.getByText('Reversing spotter procedure')).toBeInTheDocument();
    expect(screen.getByText('Not yet assessed')).toBeInTheDocument();
    // Evidence is shown via its type/navigation label, never the raw
    // reference_id UUID.
    expect(screen.queryByText('event-1')).not.toBeInTheDocument();
  });

  it('Controls tab aggregates controls across findings without a raw UUID label', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);

    renderPage();
    await waitFor(() => expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('tab', { name: 'Controls' }));
    expect(screen.getByText('Reversing spotter procedure')).toBeInTheDocument();
    expect(screen.queryByText(CONTROL_ID)).not.toBeInTheDocument();
  });

  it('Evidence tab aggregates evidence across findings, grouped by finding', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);

    renderPage();
    await waitFor(() => expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('tab', { name: 'Evidence' }));
    expect(screen.getByText('Reversing near miss at loading dock')).toBeInTheDocument();
    expect(screen.getByText('Event evidence')).toBeInTheDocument();
  });

  it('Actions tab shows an honest empty state when no findings have linked actions', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);
    vi.mocked(listFindingActions).mockResolvedValue({ items: [], total: 0 });

    renderPage();
    await waitFor(() => expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('tab', { name: 'Actions' }));
    await waitFor(() => expect(screen.getByText('No actions linked to this assessment')).toBeInTheDocument());
  });

  it('hides the "Assess effectiveness" control without risk_assessment:write permission', async () => {
    vi.mocked(getRiskAssessment).mockResolvedValue(DETAIL);
    vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);
    vi.mocked(listFindingActions).mockResolvedValue({ items: [], total: 0 });

    renderPage(ASSESSMENT_ID, { hasPermission: () => false });
    await waitFor(() => expect(screen.getByText('Q3 Enterprise Assessment')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('tab', { name: 'Controls' }));
    expect(screen.queryByRole('button', { name: 'Assess effectiveness' })).not.toBeInTheDocument();
  });

  it('handles a 404 with a calm not-found state, not a scary error', async () => {
    vi.mocked(getRiskAssessment).mockRejectedValue(new ApiError('Not found.', { status: 404 }));

    renderPage();
    await waitFor(() => expect(screen.getByText('Risk assessment not found')).toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a calm access-denied state on a 403', async () => {
    vi.mocked(getRiskAssessment).mockRejectedValue(
      new ApiError('Missing risk_assessment:read permission in the requested organization.', { status: 403 }),
    );

    renderPage();
    await waitFor(() => expect(screen.getByText("You don't have permission to view this")).toBeInTheDocument());
  });

  it('shows the no-organization empty state when no identity is resolved', () => {
    render(
      <AuthProviderStub>
        <MemoryRouter initialEntries={[`/risk-assessments/${ASSESSMENT_ID}`]}>
          <Routes>
            <Route path="/risk-assessments/:assessmentId" element={<RiskAssessmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProviderStub>,
    );
    expect(screen.getByText('No organization context available')).toBeInTheDocument();
  });

  describe('building an assessment', () => {
    const FINDING = DETAIL.findings[0];

    async function open(detail: RiskAssessmentDetail, authValue: Record<string, unknown> = {}) {
      vi.mocked(getRiskAssessment).mockResolvedValue(detail);
      vi.mocked(getRiskAssessmentReport).mockResolvedValue(REPORT);
      vi.mocked(listFindingActions).mockResolvedValue({ items: [], total: 0 });
      renderPage(ASSESSMENT_ID, authValue);
      await userEvent.click(await screen.findByRole('tab', { name: /Findings/ }));
    }

    it('adds a rated finding with evidence, and shows it opened', async () => {
      vi.mocked(listRiskAreas).mockResolvedValue({
        items: [{ concept_id: 'area-1', concept_key: 'WORKING_AT_HEIGHT', label: 'Working At Height', scope: 'GLOBAL' }],
      });
      vi.mocked(createFinding).mockResolvedValue({ ...FINDING, id: 'new', title: 'Open edge', controls: [], evidence: [] });
      await open({ ...DETAIL, findings: [] });

      expect(screen.getByRole('button', { name: 'Send for review' })).toBeDisabled();
      expect(screen.getByText('Add at least one finding first.')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Add a finding' }));
      const drawer = within(screen.getByRole('dialog'));
      await userEvent.type(drawer.getByLabelText('What is the hazard?'), 'Open edge');
      await drawer.findByRole('option', { name: 'Working At Height' });
      await userEvent.selectOptions(drawer.getByLabelText('Risk area'), 'area-1');
      await userEvent.selectOptions(drawer.getByLabelText('How likely is it?'), '3');
      await userEvent.click(drawer.getByRole('button', { name: 'Add finding' }));
      expect(drawer.getByText('Choose both, or leave both blank.')).toBeInTheDocument();
      expect(createFinding).not.toHaveBeenCalled();

      await userEvent.selectOptions(drawer.getByLabelText('How bad could it be?'), '5');
      await userEvent.type(drawer.getByLabelText(/What did you see/), 'Site walk: no rails');
      await userEvent.click(drawer.getByRole('button', { name: 'Add finding' }));

      expect(await screen.findByRole('button', { name: /Open edge/ })).toHaveAttribute('aria-expanded', 'true');
      expect(createFinding).toHaveBeenCalledWith('org-1', ASSESSMENT_ID, {
        risk_area_concept_id: 'area-1',
        title: 'Open edge',
        likelihood: 3,
        consequence: 5,
        evidence: [{ evidence_type: 'OTHER', reference_label: 'Site walk: no rails' }],
      });
      expect(screen.getByRole('button', { name: 'Send for review' })).toBeEnabled();
    });

    it('does not record the rating again when only the wording changed', async () => {
      vi.mocked(updateFinding).mockResolvedValue({ ...FINDING, title: 'New words' });
      await open(DETAIL);
      await userEvent.click(screen.getByRole('button', { name: /Reversing near miss/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const drawer = within(screen.getByRole('dialog'));
      await userEvent.clear(drawer.getByLabelText('What is the hazard?'));
      await userEvent.type(drawer.getByLabelText('What is the hazard?'), 'New words');
      await userEvent.click(drawer.getByRole('button', { name: 'Save changes' }));

      expect(await screen.findByText('New words')).toBeInTheDocument();
      expect(updateFinding).toHaveBeenCalledWith('org-1', ASSESSMENT_ID, FINDING_ID, {
        title: 'New words',
        description: FINDING.description,
      });
    });

    it('adds a control and rates the risk that is left', async () => {
      vi.mocked(updateFinding).mockReset();
      vi.mocked(createControl).mockResolvedValue({ ...FINDING.controls[0], id: 'c2', description: 'Marked walkway' });
      vi.mocked(updateFinding).mockResolvedValue({ ...FINDING, residual_likelihood: 1, residual_consequence: 3, residual_risk_score: 3, residual_risk_classification: 'LOW' });
      await open(DETAIL);
      await userEvent.click(screen.getByRole('button', { name: /Reversing near miss/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Add a control' }));
      let dialog = within(screen.getByRole('dialog'));
      await userEvent.type(dialog.getByLabelText('What reduces the risk?'), 'Marked walkway');
      await userEvent.click(dialog.getByRole('button', { name: 'Add control' }));
      expect(dialog.getByRole('alert')).toHaveTextContent('Answer all three questions.');
      await userEvent.selectOptions(dialog.getByLabelText('What kind of control is it?'), 'ENGINEERING');
      await userEvent.selectOptions(dialog.getByLabelText('Is it in place?'), 'IN_PLACE');
      await userEvent.click(dialog.getByRole('button', { name: 'Add control' }));
      expect(await screen.findByText('Marked walkway')).toBeInTheDocument();
      expect(screen.getByText('Reversing spotter procedure')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Rate risk with controls' }));
      dialog = within(screen.getByRole('dialog'));
      await userEvent.selectOptions(dialog.getByLabelText('How likely is it?'), '1');
      await userEvent.selectOptions(dialog.getByLabelText('How bad could it be?'), '3');
      await userEvent.click(dialog.getByRole('button', { name: 'Save rating' }));
      expect(await screen.findByText('LOW (3)')).toBeInTheDocument();
      expect(updateFinding).toHaveBeenCalledWith('org-1', ASSESSMENT_ID, FINDING_ID, { residual_likelihood: 1, residual_consequence: 3 });
    });

    it('names the site the assessment covers', async () => {
      vi.mocked(listSites).mockResolvedValue([
        { id: 's1', name: 'North Yard', location: null, country: null, status: 'active', organization_id: 'org-1' },
      ]);
      await open({ ...DETAIL, scope: 'SITE', site_id: 's1' });
      expect(await screen.findByText(/Baseline · North Yard/)).toBeInTheDocument();
    });

    it('lets a person accept a suggested finding, which must then be rated', async () => {
      vi.mocked(updateFinding).mockReset();
      const suggested = { ...FINDING, candidate_status: 'IDENTIFIED' as const, likelihood: null, consequence: null };
      vi.mocked(updateFinding).mockResolvedValue({ ...suggested, candidate_status: 'ACCEPTED' });
      await open({ ...DETAIL, findings: [suggested] });
      expect(screen.getByText('Accept or reject every suggested finding first: 1 left.')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /Reversing near miss/ }));
      expect(screen.queryByRole('button', { name: 'Edit or rate' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Accept' }));

      expect(await screen.findByRole('button', { name: 'Edit or rate' })).toBeInTheDocument();
      expect(updateFinding).toHaveBeenCalledWith('org-1', ASSESSMENT_ID, FINDING_ID, { candidate_status: 'ACCEPTED' });
      expect(screen.getByText('Rate every finding first: 1 still needs a rating.')).toBeInTheDocument();
    });

    it('does not count a rejected suggestion as a finding', async () => {
      await open({ ...DETAIL, findings: [{ ...FINDING, candidate_status: 'REJECTED', likelihood: null, consequence: null }] });
      expect(screen.getByText('Add at least one finding first.')).toBeInTheDocument();
    });

    it('tells an organization’s own risk area from SIE’s with the same name', async () => {
      vi.mocked(listRiskAreas).mockResolvedValue({
        items: [
          { concept_id: 'a', concept_key: 'FIRE_SAFETY', label: 'Fire Safety', scope: 'GLOBAL' },
          { concept_id: 'b', concept_key: 'FIRE_SAFETY', label: 'Fire Safety', scope: 'ORGANIZATION' },
        ],
      });
      await open(DETAIL);
      await userEvent.click(screen.getByRole('button', { name: 'Add a finding' }));
      expect(await screen.findByRole('option', { name: 'Fire Safety' })).toHaveValue('a');
      expect(screen.getByRole('option', { name: 'Fire Safety (your organization)' })).toHaveValue('b');
    });

    it('will not send an unrated finding for review', async () => {
      await open({ ...DETAIL, findings: [{ ...FINDING, likelihood: null, consequence: null }] });
      expect(screen.getByRole('button', { name: 'Send for review' })).toBeDisabled();
      expect(screen.getByText('Rate every finding first: 1 still needs a rating.')).toBeInTheDocument();
    });

    it('shows what is outstanding before approving, then locks the assessment', async () => {
      const { findings: _findings, ...summary } = DETAIL;
      vi.mocked(progressRiskAssessment).mockResolvedValue({ ...summary, status: 'APPROVED' });
      await open({ ...DETAIL, status: 'IN_REVIEW' });
      vi.mocked(getRiskAssessmentReport).mockResolvedValue({
        ...REPORT,
        readiness: { ...REPORT.readiness, status: 'NOT_READY', reasons: ['1 finding(s) have no supporting evidence.'] },
      });
      await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
      const dialog = within(screen.getByRole('dialog'));
      expect(await dialog.findByText('1 finding(s) have no supporting evidence.')).toBeInTheDocument();
      await userEvent.click(dialog.getByRole('button', { name: 'Approve' }));

      expect(await screen.findByText('Approved')).toBeInTheDocument();
      expect(progressRiskAssessment).toHaveBeenCalledWith('org-1', ASSESSMENT_ID, 'approve');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Add a finding' })).not.toBeInTheDocument();
    });

    it('offers no approval to someone who may only write', async () => {
      await open({ ...DETAIL, status: 'IN_REVIEW' }, { hasPermission: (p: string) => p === 'risk_assessment:write' });
      expect(screen.getByRole('button', { name: 'Add a finding' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    });
  });
});
