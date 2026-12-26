import type {
  Currency,
  GrantPilotState,
  Opportunity,
  OpportunityState,
  OpportunityType,
  OrgProfile,
  ProposalParagraph,
  Role,
  SectionState,
} from '../types/grantpilot';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

export function isApiConfigured(): boolean {
  return API_BASE.length > 0;
}

export function getApiBaseUrl(): string {
  return API_BASE;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE) {
    throw new Error('VITE_API_URL not configured.');
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || json?.ok === false) {
      throw new Error(json?.error || `Request failed (${res.status})`);
    }
    return json as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export const apiClient = {
  health: () => request<{ ok: boolean; version: string; database: string }>('/api/health'),
  getState: () => request<{ ok: true; state: GrantPilotState }>('/api/state'),
  setRole: (role: Role) =>
    request<{ ok: true; activeRole: Role }>('/api/role', {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),
  createOpportunity: (payload: {
    title: string;
    funder: string;
    type: OpportunityType;
    currency: Currency;
    budgetMin: number;
    budgetMax: number;
    deadline: string;
    internalReviewDeadline: string;
    eligibilitySummary: string;
    documentText: string;
  }) =>
    request<{ ok: true; opportunity: Opportunity }>('/api/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  extractRequirements: (oppId: string) =>
    request<{ ok: true; opportunity: Opportunity }>(`/api/opportunities/${oppId}/extract`, {
      method: 'POST',
    }),
  toggleChecklistItem: (oppId: string, itemId: string) =>
    request<{ ok: true; opportunity: Opportunity }>(
      `/api/opportunities/${oppId}/checklist/${itemId}/toggle`,
      { method: 'POST' }
    ),
  addGapTask: (oppId: string, gapText: string, sourceQuote: string) =>
    request<{ ok: true; opportunity: Opportunity }>(`/api/opportunities/${oppId}/checklist/gap`, {
      method: 'POST',
      body: JSON.stringify({ gapText, sourceQuote }),
    }),
  generateDraft: (oppId: string) =>
    request<{ ok: true; opportunity: Opportunity }>(`/api/opportunities/${oppId}/draft`, {
      method: 'POST',
    }),
  updateSection: (
    oppId: string,
    secId: string,
    payload: { paragraphs?: ProposalParagraph[]; assigneeId?: string | null }
  ) =>
    request<{ ok: true; opportunity: Opportunity }>(
      `/api/opportunities/${oppId}/sections/${secId}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    ),
  insertLibraryAnswer: (oppId: string, secId: string, answerId: string) =>
    request<{ ok: true; opportunity: Opportunity }>(
      `/api/opportunities/${oppId}/sections/${secId}/insert-answer`,
      { method: 'POST', body: JSON.stringify({ answerId }) }
    ),
  addComment: (oppId: string, secId: string, text: string) =>
    request<{ ok: true; opportunity: Opportunity }>(
      `/api/opportunities/${oppId}/sections/${secId}/comments`,
      { method: 'POST', body: JSON.stringify({ text }) }
    ),
  transitionSection: (oppId: string, secId: string, target: SectionState, comment?: string) =>
    request<{ ok: true; opportunity: Opportunity }>(
      `/api/opportunities/${oppId}/sections/${secId}/transition`,
      { method: 'POST', body: JSON.stringify({ target, comment }) }
    ),
  transitionOpportunity: (oppId: string, target: OpportunityState) =>
    request<{ ok: true; opportunity: Opportunity }>(`/api/opportunities/${oppId}/transition`, {
      method: 'POST',
      body: JSON.stringify({ target }),
    }),
  recordSubmission: (
    oppId: string,
    submittedDate: string,
    referenceNumber: string,
    notes: string
  ) =>
    request<{ ok: true; opportunity: Opportunity }>(`/api/opportunities/${oppId}/submission`, {
      method: 'POST',
      body: JSON.stringify({ submittedDate, referenceNumber, notes }),
    }),
  createLibraryItem: (payload: {
    title: string;
    category: string;
    tags: string[];
    content: string;
  }) =>
    request<{ ok: true; id: string }>('/api/library', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLibraryItem: (
    id: string,
    payload: { title?: string; category?: string; tags?: string[]; content?: string }
  ) =>
    request<{ ok: true; version: number }>(`/api/library/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteLibraryItem: (id: string) =>
    request<{ ok: true }>(`/api/library/${id}`, { method: 'DELETE' }),
  updateProfile: (profile: OrgProfile) =>
    request<{ ok: true; profile: OrgProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),
  resetDemo: () => request<{ ok: true; state: GrantPilotState }>('/api/reset', { method: 'POST' }),
};
