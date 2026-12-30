import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/api/errors';
import { AuthProviderStub } from '../../test/authTestUtils';
import { DocumentsSection } from './DocumentsSection';

vi.mock('../../services/api/documents', () => ({ listDocuments: vi.fn(), uploadDocument: vi.fn(), removeDocument: vi.fn() }));

import { listDocuments, removeDocument, uploadDocument } from '../../services/api/documents';

const DOC = { id: 'd1', title: 'Roof procedure', publisher: 'Acme', created_at: '2026-12-01T12:00:00Z', searchable: true };
const onChanged = vi.fn();

function renderSection(permissions = ['knowledge:read', 'knowledge:manage']) {
  return render(
    <AuthProviderStub value={{ hasPermission: (p: string) => permissions.includes(p) }}>
      <DocumentsSection organizationId="org-1" onChanged={onChanged} />
    </AuthProviderStub>,
  );
}

const file = (name = 'Roof_procedure.pdf') => new File(['text'], name, { type: 'application/pdf' });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listDocuments).mockResolvedValue({ items: [DOC], total: 1 });
});

describe('DocumentsSection', () => {
  it('lists documents without upload or remove for someone who may only read', async () => {
    renderSection(['knowledge:read']);
    expect(await screen.findByText('Roof procedure')).toBeInTheDocument();
    expect(screen.getByText('Searchable')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('suggests a title from the file, uploads it, then reloads the list', async () => {
    vi.mocked(uploadDocument).mockResolvedValue(DOC);
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Upload a document' }));
    const drawer = within(screen.getByRole('dialog'));
    await userEvent.click(drawer.getByRole('button', { name: 'Upload' }));
    expect(drawer.getByRole('alert')).toHaveTextContent('Choose a file.');

    const chosen = file();
    await userEvent.upload(drawer.getByLabelText('File'), chosen);
    expect(drawer.getByLabelText('Title')).toHaveValue('Roof procedure');
    await userEvent.click(drawer.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByText(/“Roof procedure” was added/)).toBeInTheDocument();
    expect(uploadDocument).toHaveBeenCalledWith('org-1', { file: chosen, title: 'Roof procedure', publisher: undefined });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(listDocuments).toHaveBeenCalledTimes(2));
    expect(onChanged).toHaveBeenCalled();
  });

  it('keeps a title the person typed when they pick a different file', async () => {
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Upload a document' }));
    const drawer = within(screen.getByRole('dialog'));
    await userEvent.type(drawer.getByLabelText('Title'), 'My title');
    await userEvent.upload(drawer.getByLabelText('File'), file());
    expect(drawer.getByLabelText('Title')).toHaveValue('My title');
  });

  it('shows why a file was refused and stays open', async () => {
    vi.mocked(uploadDocument).mockRejectedValue(new ApiError('SIE found no text it could use in this file.', { status: 422 }));
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Upload a document' }));
    const drawer = within(screen.getByRole('dialog'));
    await userEvent.upload(drawer.getByLabelText('File'), file('scan.pdf'));
    await userEvent.click(drawer.getByRole('button', { name: 'Upload' }));
    expect(await drawer.findByRole('alert')).toHaveTextContent('no text it could use');
    expect(drawer.getByRole('button', { name: 'Upload' })).toBeEnabled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('removes a document only after confirmation', async () => {
    vi.mocked(removeDocument).mockResolvedValue(undefined);
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Roof procedure' }));
    expect(removeDocument).not.toHaveBeenCalled();
    vi.mocked(listDocuments).mockResolvedValue({ items: [], total: 0 });
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));

    expect(await screen.findByText('No documents yet')).toBeInTheDocument();
    expect(removeDocument).toHaveBeenCalledWith('org-1', 'd1');
  });

  it('loads the rest of a long list on request', async () => {
    vi.mocked(listDocuments).mockResolvedValueOnce({ items: [DOC], total: 2 });
    renderSection();
    vi.mocked(listDocuments).mockResolvedValueOnce({ items: [{ ...DOC, id: 'd2', title: 'Second' }], total: 2 });
    await userEvent.click(await screen.findByRole('button', { name: 'Show more (1 left)' }));
    expect(await screen.findByText('Second')).toBeInTheDocument();
    expect(listDocuments).toHaveBeenLastCalledWith('org-1', 1);
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument();
  });
});
