import {
  getGetBrowserCsrfUrl, getGetMeUrl, getListMySubmissionsUrl, getListPendingSubmissionsUrl, getLogoutSessionUrl,
  getReviewSongSubmissionUrl, getSubmitSongUrl, getUpdatePreferencesUrl,
  getGetMySongDraftUrl, getListMySongDraftsUrl, getSaveMySongDraftUrl, getSubmitMySongDraftUrl,
  type AccountProfile, type CsrfToken, type HttpValidationProblemDetails, type NewSongSubmission,
  type PreferencesUpdate, type SubmissionPage, type SubmissionReceipt, type SubmissionReview, type SubmissionStatus,
  type SongDraftDetails, type SongDraftPage, type SongDraftSubmission, type SongDraftUpdate,
} from '../../../../../packages/api-client/src/catalog';
import { publicUrl } from '../catalog/catalog-paths';

export class AccountApiError extends Error {
  constructor(readonly status: number, readonly problem?: HttpValidationProblemDetails) {
    super(`Account API returned HTTP ${status}.`);
  }
}

export function createBrowserSession(apiOrigin?: string) {
  const url = (path: string) => apiOrigin ? new URL(path, apiOrigin).href : publicUrl(path);

  async function request(path: string, init?: RequestInit) {
    const response = await fetch(apiOrigin ? url(path) : path, { credentials: 'include', ...init, cache: 'no-store' });
    if (!response.ok) {
      const problem = await response.json().catch(() => undefined) as HttpValidationProblemDetails | undefined;
      throw new AccountApiError(response.status, problem);
    }
    return response;
  }

  async function csrfHeaders() {
    const response = await request(getGetBrowserCsrfUrl());
    const { token }: CsrfToken = await response.json();
    return { 'X-CSRF-TOKEN': token };
  }

  return {
    loginUrl: url('/session/login'),
    registerUrl: url('/Identity/Account/Register'),
    manageUrl: url('/Identity/Account/Manage'),
    async getMe(signal?: AbortSignal): Promise<AccountProfile | null> {
      try {
        return await (await request(getGetMeUrl(), { signal })).json();
      } catch (error) {
        if (error instanceof AccountApiError && (error.status === 401 || error.status === 403)) return null;
        throw error;
      }
    },
    async updatePreferences(preferences: PreferencesUpdate): Promise<AccountProfile> {
      const response = await request(getUpdatePreferencesUrl(), {
        method: 'PUT', headers: { ...await csrfHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences),
      });
      return response.json();
    },
    async logout() {
      await request(getLogoutSessionUrl(), { method: 'POST', headers: await csrfHeaders() });
    },
    async submitSong(song: NewSongSubmission, asGuest: boolean): Promise<SubmissionReceipt> {
      const headers = asGuest ? {} : await csrfHeaders();
      return (await request(getSubmitSongUrl(), {
        method: 'POST', credentials: asGuest ? 'omit' : 'include',
        headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(song),
      })).json();
    },
    async reviewSubmissions(status: SubmissionStatus, page: number, signal?: AbortSignal): Promise<SubmissionPage> {
      return (await request(getListPendingSubmissionsUrl({ page, status }), { signal })).json();
    },
    async mySubmissions(page: number, signal?: AbortSignal): Promise<SubmissionPage> {
      return (await request(getListMySubmissionsUrl({ page }), { signal })).json();
    },
    async myDrafts(page: number, signal?: AbortSignal): Promise<SongDraftPage> {
      return (await request(getListMySongDraftsUrl({ page }), { signal })).json();
    },
    async getDraft(id: string, signal?: AbortSignal): Promise<SongDraftDetails> {
      return (await request(getGetMySongDraftUrl(id), { signal })).json();
    },
    async saveDraft(id: string, input: SongDraftUpdate): Promise<SongDraftDetails> {
      return (await request(getSaveMySongDraftUrl(id), {
        method: 'PUT', headers: { ...await csrfHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })).json();
    },
    async submitDraft(id: string, input: SongDraftSubmission): Promise<SubmissionReceipt> {
      return (await request(getSubmitMySongDraftUrl(id), {
        method: 'POST', headers: { ...await csrfHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })).json();
    },
    async reviewSong(id: string, review: SubmissionReview): Promise<SubmissionReceipt> {
      return (await request(getReviewSongSubmissionUrl(id), {
        method: 'PUT', headers: { ...await csrfHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(review),
      })).json();
    },
  };
}

export const browserSession = createBrowserSession(process.env.EXPO_PUBLIC_IDENTITY_ORIGIN);
