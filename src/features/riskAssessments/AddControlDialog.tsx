import { type FormEvent, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { createControl, type ControlStatus, type ControlType, type RiskAssessmentFinding, type RiskControl } from '../../services/api/riskAssessments';
import { FIELD_CLASS, saveErrorText } from './formErrors';
import { CONTROL_STATUS_OPTIONS, CONTROL_TYPE_OPTIONS } from './riskAssessmentLabels';

/** Records a control on a finding. Whether it works is assessed separately. Mount only while open. */
export function AddControlDialog({
  onClose,
  organizationId,
  assessmentId,
  finding,
  onAdded,
}: {
  onClose: () => void;
  organizationId: string;
  assessmentId: string;
  finding: RiskAssessmentFinding;
  onAdded: (control: RiskControl) => void;
}) {
  const [description, setDescription] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const attempt = useRef<{ body: string; key: string } | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!description.trim() || !type || !status) {
      setError('Answer all three questions.');
      return;
    }
    const body = { description: description.trim(), control_type: type as ControlType, status: status as ControlStatus };
    const serialized = JSON.stringify(body);
    if (attempt.current?.body !== serialized) attempt.current = { body: serialized, key: crypto.randomUUID() };
    setError(null);
    setSubmitting(true);
    try {
      onAdded(await createControl(organizationId, assessmentId, finding.id, body, attempt.current.key));
      onClose();
    } catch (caught) {
      setError(saveErrorText(caught, 'Could not add this control.', { retrySafe: true }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title="Add a control">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <p className="text-sm text-text-secondary">{finding.title}</p>
        <Textarea
          label="What reduces the risk?"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="For example: Guard rails on all open edges"
          className={FIELD_CLASS}
        />
        <Select
          label="What kind of control is it?"
          value={type}
          onChange={(event) => setType(event.target.value)}
          options={[{ value: '', label: 'Choose one' }, ...CONTROL_TYPE_OPTIONS]}
          className={FIELD_CLASS}
        />
        <Select
          label="Is it in place?"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          options={[{ value: '', label: 'Choose one' }, ...CONTROL_STATUS_OPTIONS]}
          className={FIELD_CLASS}
        />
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
            {submitting ? 'Adding…' : 'Add control'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
