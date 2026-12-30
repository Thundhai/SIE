import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Section } from '../../components/layout/Section';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { type LibraryDocument, listDocuments, removeDocument } from '../../services/api/documents';
import type { AsyncState } from '../../types/common';
import { UploadDocumentDrawer } from './UploadDocumentDrawer';

/** The organization's own documents: what SIE can search and answer from. */
export function DocumentsSection({ organizationId, onChanged }: { organizationId: string; onChanged: () => void }) {
  const canManage = useAuth().hasPermission('knowledge:manage');
  const [state, setState] = useState<AsyncState<{ items: LibraryDocument[]; total: number }>>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<LibraryDocument | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const closeUpload = useCallback(() => setUploading(false), []);
  const closeRemove = useCallback(() => setRemoving(null), []);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    listDocuments(organizationId, 0, controller.signal)
      .then((data) => setState({ status: 'success', data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not load documents.' });
      });
    return () => controller.abort();
  }, [organizationId, reloadToken]);

  function changed(message: string) {
    setNotice(message);
    setReloadToken((token) => token + 1);
    onChanged();
  }

  async function loadMore() {
    if (state.status !== 'success') return;
    setLoadingMore(true);
    try {
      const next = await listDocuments(organizationId, state.data.items.length);
      setState({ status: 'success', data: { items: [...state.data.items, ...next.items], total: next.total } });
    } catch {
      setNotice('Could not load more documents. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <Section title="Your documents" description="Procedures, standards and lessons SIE can search and use to answer questions.">
      {canManage && (
        <div className="mb-3">
          <Button
            onClick={() => {
              setNotice(null);
              setUploading(true);
            }}
          >
            Upload a document
          </Button>
        </div>
      )}
      {notice && (
        <p role="status" className="mb-3 text-sm text-text-secondary">
          {notice}
        </p>
      )}
      {state.status === 'loading' && <LoadingState label="Loading documents…" />}
      {state.status === 'error' && (
        <ErrorState title="Could not load documents" description={state.message} onRetry={() => setReloadToken((token) => token + 1)} />
      )}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyState
          title="No documents yet"
          description={canManage ? 'Upload a procedure so SIE can search it.' : 'No one has uploaded a document to this organization.'}
        />
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <>
          <ul className="flex flex-col gap-2">
            {state.data.items.map((document) => (
              <li
                key={document.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-text-primary">{document.title}</p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {document.publisher} · Added{' '}
                    {new Date(document.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge
                    tone={document.searchable ? 'success' : 'warning'}
                    label={document.searchable ? 'Searchable' : 'Not searchable'}
                  />
                  {canManage && (
                    <Button variant="secondary" size="sm" aria-label={`Remove ${document.title}`} onClick={() => setRemoving(document)}>
                      Remove
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {state.data.items.length < state.data.total && (
            <div className="mt-3">
              <Button variant="secondary" size="sm" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : `Show more (${state.data.total - state.data.items.length} left)`}
              </Button>
            </div>
          )}
        </>
      )}
      {uploading && (
        <UploadDocumentDrawer
          organizationId={organizationId}
          onClose={closeUpload}
          onUploaded={(document) => changed(`“${document.title}” was added. SIE can search it now.`)}
        />
      )}
      {removing && (
        <RemoveDialog
          organizationId={organizationId}
          document={removing}
          onClose={closeRemove}
          onRemoved={() => changed(`“${removing.title}” was removed.`)}
        />
      )}
    </Section>
  );
}

function RemoveDialog({
  organizationId,
  document,
  onClose,
  onRemoved,
}: {
  organizationId: string;
  document: LibraryDocument;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await removeDocument(organizationId, document.id);
      onRemoved();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not remove this document.');
      setBusy(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title="Remove this document?">
      <div className="flex flex-col gap-4">
        <p className="break-words text-sm font-medium text-text-primary">{document.title}</p>
        <p className="text-sm text-text-secondary">SIE will stop using it in searches and answers. This can’t be undone.</p>
        {error && (
          <p role="alert" className="text-sm text-critical">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy ? 'Removing…' : 'Remove'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
