import { type FormEvent, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { updateFinding, type RiskAssessmentFinding } from '../../services/api/riskAssessments';
import { saveErrorText } from './formErrors';
import { type Rating, RatingFields } from './RatingFields';

/** Rates the risk that is left once the controls are working. Mount only while open. */
export function ResidualRiskDialog({
  onClose,
  organizationId,
  assessmentId,
  finding,
  onSaved,
}: {
  onClose: () => void;
  organizationId: string;
  assessmentId: string;
  finding: RiskAssessmentFinding;
  onSaved: (finding: RiskAssessmentFinding) => void;
}) {
  const [rating, setRating] = useState<Rating>({
    likelihood: finding.residual_likelihood?.toString() ?? '',
    consequence: finding.residual_consequence?.toString() ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!rating.likelihood || !rating.consequence) {
      setError('Choose both answers.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      onSaved(
        await updateFinding(organizationId, assessmentId, finding.id, {
          residual_likelihood: Number(rating.likelihood),
          residual_consequence: Number(rating.consequence),
        }),
      );
      onClose();
    } catch (caught) {
      setError(saveErrorText(caught, 'Could not save this rating.', { retrySafe: false }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title="Risk with controls in place">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <p className="text-sm text-text-secondary">{finding.title}</p>
        <RatingFields value={rating} onChange={setRating} />
        {error && (
          <p role="alert" className="text-sm text-critical">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save rating'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
