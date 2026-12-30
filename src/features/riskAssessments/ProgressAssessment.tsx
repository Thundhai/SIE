import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import {
  getRiskAssessmentReport,
  progressRiskAssessment,
  type RiskAssessmentDetail,
  type RiskAssessmentSummary,
} from '../../services/api/riskAssessments';
import { saveErrorText } from './formErrors';

const STEPS = {
  DRAFT: {
    step: 'submit',
    permission: 'risk_assessment:write',
    button: 'Send for review',
    title: 'Send for review?',
    explain: 'Someone who can approve risk assessments will then be able to approve it. It can still be edited until then.',
    fallback: 'Could not send this for review.',
  },
  IN_REVIEW: {
    step: 'approve',
    permission: 'risk_assessment:approve',
    button: 'Approve',
    title: 'Approve this assessment?',
    explain: 'Your approval is recorded with today’s date. After that the assessment and its findings can’t be edited.',
    fallback: 'Could not approve this assessment.',
  },
} as const;

/** The next step for an assessment: send a draft for review, or approve one in review. */
export function ProgressAssessment({
  organizationId,
  assessment,
  onProgressed,
}: {
  organizationId: string;
  assessment: RiskAssessmentDetail;
  onProgressed: (updated: RiskAssessmentSummary) => void;
}) {
  const { hasPermission } = useAuth();
  const [open, setOpen] = useState(false);
  if (assessment.status !== 'DRAFT' && assessment.status !== 'IN_REVIEW') return null;
  const step = STEPS[assessment.status];
  if (!hasPermission(step.permission)) return null;

  const unrated = assessment.findings.filter((f) => f.likelihood === null && f.candidate_status !== 'REJECTED').length;
  const suggested = assessment.findings.filter(
    (f) => f.candidate_status === 'IDENTIFIED' || f.candidate_status === 'UNDER_REVIEW',
  ).length;
  const blocker =
    assessment.findings.every((f) => f.candidate_status === 'REJECTED')
      ? 'Add at least one finding first.'
      : suggested > 0
        ? `Accept or reject every suggested finding first: ${suggested} left.`
        : unrated > 0
        ? `Rate every finding first: ${unrated} still ${unrated === 1 ? 'needs' : 'need'} a rating.`
        : null;

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button onClick={() => setOpen(true)} disabled={Boolean(blocker)}>
        {step.button}
      </Button>
      {blocker && <p className="text-xs text-text-muted">{blocker}</p>}
      {open && (
        <ConfirmStep
          step={step}
          organizationId={organizationId}
          assessmentId={assessment.id}
          onClose={() => setOpen(false)}
          onProgressed={onProgressed}
        />
      )}
    </div>
  );
}

function ConfirmStep({
  step,
  organizationId,
  assessmentId,
  onClose,
  onProgressed,
}: {
  step: (typeof STEPS)[keyof typeof STEPS];
  organizationId: string;
  assessmentId: string;
  onClose: () => void;
  onProgressed: (updated: RiskAssessmentSummary) => void;
}) {
  const [concerns, setConcerns] = useState<string[] | 'loading' | 'unavailable'>('loading');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getRiskAssessmentReport(organizationId, assessmentId, controller.signal)
      .then((report) => setConcerns(report.readiness.reasons))
      .catch(() => {
        if (!controller.signal.aborted) setConcerns('unavailable');
      });
    return () => controller.abort();
  }, [organizationId, assessmentId]);

  async function confirm() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      onProgressed(await progressRiskAssessment(organizationId, assessmentId, step.step));
      onClose();
    } catch (caught) {
      setError(saveErrorText(caught, step.fallback, { retrySafe: false }));
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={step.title}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text-secondary">{step.explain}</p>
        {concerns === 'loading' && <p className="text-sm text-text-muted">Checking what is outstanding…</p>}
        {concerns === 'unavailable' && (
          <p className="text-sm text-warning">SIE could not check what is outstanding. Look through the findings before you continue.</p>
        )}
        {Array.isArray(concerns) && concerns.length > 0 && (
          <div className="rounded-md border border-border bg-surface-muted p-3 text-sm">
            <p className="font-medium text-text-primary">Still outstanding</p>
            <ul className="mt-1 list-inside list-disc text-text-secondary">
              {concerns.map((concern) => (
                <li key={concern}>{concern}</li>
              ))}
            </ul>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-critical">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={submitting || concerns === 'loading'}>
            {submitting ? 'Saving…' : step.button}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
