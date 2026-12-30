import { type FormEvent, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import {
  createRiskAssessment,
  type AssessmentType,
  type CreateRiskAssessmentBody,
  type RiskAssessmentDetail,
} from '../../services/api/riskAssessments';
import type { Site } from '../../services/api/sites';
import { FIELD_CLASS, saveErrorText } from './formErrors';
import { ASSESSMENT_TYPE_OPTIONS } from './riskAssessmentLabels';

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export interface CreateAssessmentDrawerProps {
  isOpen: boolean;
  /** Keep this stable: the drawer takes focus again when it changes. */
  onClose: () => void;
  organizationId: string;
  sites: Site[];
  onCreated: (assessment: RiskAssessmentDetail) => void;
}

/** Starts a draft. Findings, controls and ratings are added on its own page. */
export function CreateAssessmentDrawer({ isOpen, onClose, organizationId, sites, onCreated }: CreateAssessmentDrawerProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState('');
  const [siteId, setSiteId] = useState('');
  const [date, setDate] = useState(today);
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<{ title?: string; type?: string; date?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // One key per distinct form: retrying the same one cannot create two.
  const attempt = useRef<{ body: string; key: string } | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    const found = {
      ...(title.trim() ? {} : { title: 'Give the assessment a title.' }),
      ...(type ? {} : { type: 'Choose why you are doing it.' }),
      ...(date ? {} : { date: 'Choose a date.' }),
    };
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const body: CreateRiskAssessmentBody = {
      ...(siteId ? { scope: 'SITE', site_id: siteId } : { scope: 'ORGANIZATION' }),
      title: title.trim(),
      assessment_type: type as AssessmentType,
      // Midday, so the day reads the same in nearby time zones.
      assessment_date: new Date(`${date}T12:00:00`).toISOString(),
      ...(reference.trim() ? { reference: reference.trim() } : {}),
    };
    const serialized = JSON.stringify(body);
    if (attempt.current?.body !== serialized) attempt.current = { body: serialized, key: crypto.randomUUID() };

    setSubmitting(true);
    try {
      onCreated(await createRiskAssessment(organizationId, body, attempt.current.key));
    } catch (error) {
      setSubmitError(saveErrorText(error, 'Could not create this assessment.', { retrySafe: true }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="New risk assessment">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <Input
          label="What are you assessing?"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={255}
          placeholder="For example: Roof repairs, warehouse 2"
          errorText={errors.title}
          className={FIELD_CLASS}
        />
        <Select
          label="Why are you doing it?"
          value={type}
          onChange={(event) => setType(event.target.value)}
          options={[{ value: '', label: 'Choose one' }, ...ASSESSMENT_TYPE_OPTIONS]}
          errorText={errors.type}
          className={FIELD_CLASS}
        />
        <Select
          label="Where does it apply?"
          value={siteId}
          onChange={(event) => setSiteId(event.target.value)}
          options={[{ value: '', label: 'The whole organization' }, ...sites.map((site) => ({ value: site.id, label: site.name }))]}
          helperText="This can’t be changed later."
          className={FIELD_CLASS}
        />
        <Input
          label="Assessment date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          errorText={errors.date}
          className={FIELD_CLASS}
        />
        <Input
          label="Your reference (optional)"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
          maxLength={100}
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
            {submitting ? 'Creating…' : 'Create draft'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
