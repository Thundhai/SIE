import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { createFinding, listRiskAreas, updateFinding, type RiskArea, type RiskAssessmentFinding } from '../../services/api/riskAssessments';
import { FIELD_CLASS, saveErrorText } from './formErrors';
import { type Rating, RatingFields, ratingError } from './RatingFields';

export interface FindingDrawerProps {
  /** Mount it only while open, so each opening starts from the current record. */
  onClose: () => void;
  organizationId: string;
  assessmentId: string;
  /** The finding to edit; omit to add one. */
  finding?: RiskAssessmentFinding;
  onSaved: (finding: RiskAssessmentFinding) => void;
}

/** Adds a finding, or edits its wording and its rating before controls. */
export function FindingDrawer({ onClose, organizationId, assessmentId, finding, onSaved }: FindingDrawerProps) {
  const [areas, setAreas] = useState<RiskArea[] | null>(null);
  const [areasFailed, setAreasFailed] = useState(false);
  const [areaId, setAreaId] = useState('');
  const [title, setTitle] = useState(finding?.title ?? '');
  const [description, setDescription] = useState(finding?.description ?? '');
  const [evidence, setEvidence] = useState('');
  const [rating, setRating] = useState<Rating>({
    likelihood: finding?.likelihood?.toString() ?? '',
    consequence: finding?.consequence?.toString() ?? '',
  });
  const [errors, setErrors] = useState<{ area?: string; title?: string; rating?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isNew = !finding;

  useEffect(() => {
    if (!isNew) return;
    const controller = new AbortController();
    listRiskAreas(organizationId, controller.signal)
      .then((result) => setAreas(result.items))
      .catch(() => {
        if (!controller.signal.aborted) setAreasFailed(true);
      });
    return () => controller.abort();
  }, [organizationId, isNew]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    const badRating = ratingError(rating);
    const found = {
      ...(isNew && !areaId ? { area: 'Choose a risk area.' } : {}),
      ...(title.trim() ? {} : { title: 'Say what the hazard is.' }),
      ...(badRating ? { rating: badRating } : {}),
    };
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const rated = rating.likelihood ? { likelihood: Number(rating.likelihood), consequence: Number(rating.consequence) } : {};
    const evidenceItems = evidence.trim() ? [{ evidence_type: 'OTHER' as const, reference_label: evidence.trim() }] : [];
    setSubmitting(true);
    try {
      const saved = finding
        ? await updateFinding(organizationId, assessmentId, finding.id, {
            title: title.trim(),
            description: description.trim() || null,
            // Only when changed: each rating sent is recorded as a new one.
            ...(rated.likelihood !== finding.likelihood || rated.consequence !== finding.consequence ? rated : {}),
            ...(evidenceItems.length ? { evidence_add: evidenceItems } : {}),
          })
        : await createFinding(organizationId, assessmentId, {
            risk_area_concept_id: areaId,
            title: title.trim(),
            ...(description.trim() ? { description: description.trim() } : {}),
            ...rated,
            evidence: evidenceItems,
          });
      onSaved(saved);
      onClose();
    } catch (error) {
      setSubmitError(saveErrorText(error, 'Could not save this finding.', { retrySafe: false }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Drawer isOpen onClose={onClose} title={isNew ? 'Add a finding' : 'Edit finding'}>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <Input
          label="What is the hazard?"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={255}
          placeholder="For example: Open edge on the roof"
          errorText={errors.title}
          className={FIELD_CLASS}
        />
        {isNew && (
          <Select
            label="Risk area"
            value={areaId}
            onChange={(event) => setAreaId(event.target.value)}
            options={[
              { value: '', label: areas || areasFailed ? 'Choose one' : 'Loading…' },
              ...(areas ?? []).map((area) => ({
                value: area.concept_id,
                // An organization may define an area with the same name as one of SIE's.
                label: area.scope === 'ORGANIZATION' ? `${area.label} (your organization)` : area.label,
              })),
            ]}
            helperText="This can’t be changed later."
            errorText={areasFailed ? 'Could not load the risk areas. Close this and try again.' : errors.area}
            className={FIELD_CLASS}
          />
        )}
        <Textarea
          label="Who could be harmed, and how? (optional)"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={4}
          maxLength={5000}
          helperText="Describe roles, such as “roofers”, rather than naming people."
          className={FIELD_CLASS}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text-primary">Risk before any controls</legend>
          <RatingFields
            value={rating}
            onChange={setRating}
            blankLabel={finding?.likelihood ? undefined : 'Rate later'}
            errorText={errors.rating}
          />
        </fieldset>
        <Input
          label={isNew ? 'What did you see or check? (optional)' : 'Add evidence (optional)'}
          value={evidence}
          onChange={(event) => setEvidence(event.target.value)}
          maxLength={500}
          helperText="Recorded as evidence for this finding. It can’t be edited or removed later."
          className={FIELD_CLASS}
        />
        {submitError && (
          <p role="alert" className="text-sm text-critical">
            {submitError}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : isNew ? 'Add finding' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
