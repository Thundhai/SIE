import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { updateFinding, type RiskAssessmentFinding } from '../../services/api/riskAssessments';
import { saveErrorText } from './formErrors';

/** A finding SIE suggested counts for nothing until a person accepts it. */
export function CandidateReview({
  organizationId,
  assessmentId,
  findingId,
  onReviewed,
}: {
  organizationId: string;
  assessmentId: string;
  findingId: string;
  onReviewed: (finding: RiskAssessmentFinding) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function review(candidate_status: 'ACCEPTED' | 'REJECTED') {
    setSaving(true);
    setError(null);
    try {
      onReviewed(await updateFinding(organizationId, assessmentId, findingId, { candidate_status }));
    } catch (caught) {
      setError(saveErrorText(caught, 'Could not save this decision.', { retrySafe: true }));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-muted p-3">
      <p className="text-sm text-text-primary">SIE suggested this finding. Accept it to rate it, or reject it if it doesn’t apply.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={saving} onClick={() => review('ACCEPTED')}>
          Accept
        </Button>
        <Button size="sm" variant="secondary" disabled={saving} onClick={() => review('REJECTED')}>
          Reject
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-critical">
          {error}
        </p>
      )}
    </div>
  );
}
