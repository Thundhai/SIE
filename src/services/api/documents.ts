import { apiRequest } from './client';

/** An organization's own documents — `backend/app/api/v1/document_library.py`. */
export interface LibraryDocument {
  id: string;
  title: string;
  publisher: string;
  created_at: string;
  /** False when SIE holds the document but cannot answer from it. */
  searchable: boolean;
}

export const DOCUMENTS_PAGE_SIZE = 100;

export function listDocuments(
  organizationId: string,
  skip = 0,
  signal?: AbortSignal,
): Promise<{ items: LibraryDocument[]; total: number }> {
  return apiRequest(`/organizations/${organizationId}/documents`, { query: { skip, limit: DOCUMENTS_PAGE_SIZE }, signal });
}

/** Resolves only once the document can be searched; a refused one is not kept. */
export function uploadDocument(
  organizationId: string,
  input: { file: File; title: string; publisher?: string },
): Promise<LibraryDocument> {
  const form = new FormData();
  form.set('file', input.file);
  form.set('title', input.title);
  if (input.publisher) form.set('publisher', input.publisher);
  return apiRequest<LibraryDocument>(`/organizations/${organizationId}/documents`, { method: 'POST', body: form });
}

export function removeDocument(organizationId: string, documentId: string): Promise<void> {
  return apiRequest<void>(`/organizations/${organizationId}/documents/${documentId}`, { method: 'DELETE' });
}
