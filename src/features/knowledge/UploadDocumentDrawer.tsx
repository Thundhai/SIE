import { type FormEvent, useId, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { Input } from '../../components/ui/Input';
import { type LibraryDocument, uploadDocument } from '../../services/api/documents';
import { ApiError, isPermissionDeniedError } from '../../services/api/errors';

const MAX_MB = 25;
const ACCEPT = '.pdf,.docx,.pptx,.xlsx,.csv,.txt,.rtf';
/** 16px on a phone: iOS zooms the page when a smaller field takes focus. */
const FIELD_CLASS = 'text-base sm:text-sm';

function uploadErrorText(error: unknown): string {
  if (error instanceof ApiError && error.isNetworkError) {
    return 'The connection dropped. Close this and check the list before uploading again.';
  }
  if (isPermissionDeniedError(error)) return 'You don’t have permission to upload documents in this organization.';
  return error instanceof Error ? error.message : 'Could not upload this file.';
}

/** "Roof_work-procedure.v2.pdf" -> "Roof work-procedure.v2" */
function titleFrom(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').replaceAll('_', ' ').trim();
}

const ignore = () => undefined;

/** Mount only while open. */
export function UploadDocumentDrawer({
  organizationId,
  onClose,
  onUploaded,
}: {
  organizationId: string;
  onClose: () => void;
  onUploaded: (document: LibraryDocument) => void;
}) {
  const fileId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [publisher, setPublisher] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (uploading) return;
    if (!file) return setError('Choose a file.');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`This file is larger than ${MAX_MB} MB.`);
    if (!title.trim()) return setError('Give the document a title.');
    setError(null);
    setUploading(true);
    try {
      onUploaded(await uploadDocument(organizationId, { file, title: title.trim(), publisher: publisher.trim() || undefined }));
      onClose();
    } catch (caught) {
      setError(uploadErrorText(caught));
      setUploading(false);
    }
  }

  // Not closable mid-upload: a refusal would go unseen.
  return (
    <Drawer isOpen onClose={uploading ? ignore : onClose} title="Upload a document">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor={fileId} className="text-xs font-medium text-text-secondary">
            File
          </label>
          <input
            id={fileId}
            type="file"
            accept={ACCEPT}
            aria-describedby={`${fileId}-help`}
            disabled={uploading}
            onChange={(event) => {
              const chosen = event.target.files?.[0] ?? null;
              setFile(chosen);
              setError(null);
              if (chosen && (!title.trim() || (file && title === titleFrom(file.name)))) setTitle(titleFrom(chosen.name));
            }}
            className="block w-full rounded-md border border-border-strong bg-surface text-sm text-text-primary file:mr-3 file:cursor-pointer file:border-0 file:bg-navy-50 file:px-3 file:py-2.5 file:text-sm file:font-medium file:text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          />
          <p id={`${fileId}-help`} className="text-xs text-text-muted">
            PDF, Word, PowerPoint, Excel or text, up to {MAX_MB} MB. Scans and photos can’t be read yet.
          </p>
        </div>
        <Input
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={500}
          disabled={uploading}
          className={FIELD_CLASS}
        />
        <Input
          label="Who published it? (optional)"
          value={publisher}
          onChange={(event) => setPublisher(event.target.value)}
          maxLength={255}
          helperText="Leave blank if it is your organization’s own document."
          disabled={uploading}
          className={FIELD_CLASS}
        />
        <div className="rounded-md border border-border bg-surface-muted p-3 text-xs text-text-secondary">
          <p>Everyone in your organization who can use Knowledge will be able to read text from this document.</p>
          <p className="mt-1">Don’t upload medical or other personal records. Keep your own copy: SIE uses the text, and you can’t download the file from here.</p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-critical">
            {error}
          </p>
        )}
        {uploading && (
          <p role="status" className="text-sm text-text-secondary">
            Uploading and reading the document. A long one can take a few minutes. Keep this page open.
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={uploading}>
            Cancel
          </Button>
          <Button type="submit" disabled={uploading}>
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
