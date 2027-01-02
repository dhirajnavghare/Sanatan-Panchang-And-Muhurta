/**
 * Project Community, Feedback, Issues, Changelog, and Lead Generation API Service
 * Endpoint: https://dhirajnavghare.com/api/v1/public/*
 * Uses public publishable project key (overridable via EXPO_PUBLIC_SANATAN_PROJECT_KEY).
 */

import { Platform } from 'react-native';

const BASE_URL = 'https://dhirajnavghare.com/api/v1/public';
const PUBLIC_PROJECT_KEY =
  process.env.EXPO_PUBLIC_SANATAN_PROJECT_KEY || 'pk_live_7z3v2fjl8iwpxtn2';
const DEFAULT_TIMEOUT_MS = 10000;

function getDefaultPageUrl(section: 'feedback' | 'issues'): string {
  if (Platform.OS === 'ios') return `ios-app://cc.sanatan.app/${section}`;
  if (Platform.OS === 'web') return `https://sanatan.cc/${section}`;
  return `android-app://cc.sanatan.app/${section}`;
}

function extractSafeHttpErrorMessage(rawText: string, status: number): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return `Server returned HTTP ${status}`;
  }
  try {
    const parsed = JSON.parse(trimmed) as { error?: unknown; message?: unknown };
    const candidate =
      typeof parsed?.error === 'string'
        ? parsed.error
        : typeof parsed?.message === 'string'
          ? parsed.message
          : '';
    if (candidate.trim()) {
      return candidate.trim().slice(0, 180);
    }
  } catch {
    // Non-JSON response body
  }
  if (/<!doctype|<html|<head|<body|<script/i.test(trimmed)) {
    return `Service temporarily unavailable (HTTP ${status})`;
  }
  const cleanText = trimmed.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return cleanText ? cleanText.slice(0, 180) : `Server returned HTTP ${status}`;
}

export class ProjectApiError extends Error {
  public readonly code: 'OFFLINE_OR_TIMEOUT' | 'HTTP_ERROR' | 'INVALID_RESPONSE';
  public readonly status?: number;

  constructor(
    message: string,
    code: 'OFFLINE_OR_TIMEOUT' | 'HTTP_ERROR' | 'INVALID_RESPONSE',
    status?: number
  ) {
    super(message);
    this.name = 'ProjectApiError';
    this.code = code;
    this.status = status;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let cleanupExternalAbort: (() => void) | null = null;
  if (controller && init.signal) {
    if (init.signal.aborted) {
      controller.abort();
    } else {
      const onExternalAbort = () => controller.abort();
      init.signal.addEventListener('abort', onExternalAbort, { once: true });
      cleanupExternalAbort = () => init.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
  const timer = controller
    ? setTimeout(() => {
        controller.abort();
      }, timeoutMs)
    : null;

  try {
    return await fetch(url, {
      ...init,
      signal: controller ? controller.signal : init.signal,
    });
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new ProjectApiError(
      isAbort
        ? 'Request timed out. Please check your internet connection and try again.'
        : 'Unable to connect. This screen requires an internet connection while core Panchang works 100% offline.',
      'OFFLINE_OR_TIMEOUT'
    );
  } finally {
    if (timer) clearTimeout(timer);
    if (cleanupExternalAbort) cleanupExternalAbort();
  }
}

async function parseJsonResponse<T>(response: Response, fallbackLabel: string): Promise<T> {
  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Network error');
    const safeDetail = extractSafeHttpErrorMessage(errorText, response.status);
    throw new ProjectApiError(
      `${fallbackLabel} (${response.status}): ${safeDetail}`,
      'HTTP_ERROR',
      response.status
    );
  }
  try {
    const data = (await response.json()) as unknown;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new ProjectApiError(`${fallbackLabel}: Invalid server response`, 'INVALID_RESPONSE');
    }
    const maybeEnvelope = data as { success?: unknown; error?: unknown; message?: unknown };
    if (maybeEnvelope.success === false) {
      const serverErr =
        typeof maybeEnvelope.error === 'string'
          ? maybeEnvelope.error
          : typeof maybeEnvelope.message === 'string'
            ? maybeEnvelope.message
            : 'Request rejected by server';
      throw new ProjectApiError(`${fallbackLabel}: ${serverErr}`, 'INVALID_RESPONSE', response.status);
    }
    if (maybeEnvelope.success !== true) {
      throw new ProjectApiError(`${fallbackLabel}: Invalid server response`, 'INVALID_RESPONSE', response.status);
    }
    return data as T;
  } catch (err) {
    if (err instanceof ProjectApiError) throw err;
    throw new ProjectApiError(`${fallbackLabel}: Invalid server response`, 'INVALID_RESPONSE');
  }
}

export interface ProjectInfo {
  id: number;
  name: string;
  slug: string;
  type?: string;
}

export interface ChangelogItem {
  id: number;
  title: string;
  description: string;
  completed_at: string;
}

export interface ChangelogResponse {
  success: boolean;
  project?: ProjectInfo;
  releases_count: number;
  changelog: ChangelogItem[];
}

export interface ContributorItem {
  id: number;
  user_id: number;
  name: string;
  role_in_project: string; // 'lead' | 'developer' | 'tester' | string
  avatar_url?: string;
  joined_at?: string;
  contributions: {
    stories_assigned: number;
    stories_completed: number;
    story_points_completed: number;
    issues_assigned: number;
    issues_resolved: number;
    issues_reported: number;
  };
}

export interface ContributorsResponse {
  success: boolean;
  project?: ProjectInfo;
  total_contributors: number;
  contributors: ContributorItem[];
}

/**
 * Computes a contributor's total contribution score:
 * - For testers: issues reported only (stories/resolved are not valid for testers)
 * - For other roles: stories done + issues resolved + issues reported
 */
export function getContributionTotal(contributor: ContributorItem): number {
  const c = contributor.contributions;
  const reported = Number(c?.issues_reported) || 0;
  const resolved = Number(c?.issues_resolved) || 0;
  const isTester = (contributor.role_in_project || '').toLowerCase().includes('tester');
  if (isTester) {
    return resolved + reported;
  }
  return (
    (Number(c?.stories_completed) || 0) +
    resolved +
    reported
  );
}

/**
 * Returns a new contributor array sorted from highest to lowest contribution total.
 */
export function sortContributorsByContribution(
  contributors: readonly ContributorItem[]
): ContributorItem[] {
  return [...contributors].sort(
    (a, b) => getContributionTotal(b) - getContributionTotal(a)
  );
}

export type FeedbackCategory = 'general' | 'bug_report' | 'feature_request' | 'praise' | 'ui_ux';

export interface FeedbackPayload {
  rating: number; // 1 to 5
  category: FeedbackCategory;
  message: string;
  user_name: string;
  user_email?: string;
  page_url?: string;
}

export interface FeedbackResponse {
  success: boolean;
  message?: string;
  feedbackId?: number;
}

export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface IssuePayload {
  title: string;
  description: string;
  steps_to_reproduce: string;
  severity: IssueSeverity;
  reporter_name: string;
  reporter_email: string;
  page_url?: string;
}

export interface IssueResponse {
  success: boolean;
  message?: string;
  issueId?: number;
}

/**
 * 1. Submit User Feedback (POST /api/v1/public/feedback)
 */
export async function submitUserFeedback(payload: FeedbackPayload): Promise<FeedbackResponse> {
  const trimmedEmail = payload.user_email?.trim();
  const response = await fetchWithTimeout(`${BASE_URL}/feedback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-project-key': PUBLIC_PROJECT_KEY,
    },
    body: JSON.stringify({
      rating: payload.rating,
      category: payload.category,
      message: payload.message,
      user_name: payload.user_name,
      ...(trimmedEmail ? { user_email: trimmedEmail } : {}),
      page_url: payload.page_url || getDefaultPageUrl('feedback'),
    }),
  });

  return parseJsonResponse<FeedbackResponse>(response, 'Feedback submission failed');
}

/**
 * 2. User-Reported Bug / Issue (POST /api/v1/public/issues)
 */
export async function submitReportedIssue(payload: IssuePayload): Promise<IssueResponse> {
  const response = await fetchWithTimeout(`${BASE_URL}/issues`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-project-key': PUBLIC_PROJECT_KEY,
    },
    body: JSON.stringify({
      ...payload,
      page_url: payload.page_url || getDefaultPageUrl('issues'),
    }),
  });

  return parseJsonResponse<IssueResponse>(response, 'Issue submission failed');
}

/**
 * 3. Live Public Changelog (GET /api/v1/public/changelog)
 */
export async function fetchPublicChangelog(signal?: AbortSignal): Promise<ChangelogResponse> {
  const response = await fetchWithTimeout(`${BASE_URL}/changelog`, {
    method: 'GET',
    headers: {
      'x-project-key': PUBLIC_PROJECT_KEY,
    },
    ...(signal ? { signal } : {}),
  });

  const result = await parseJsonResponse<ChangelogResponse>(response, 'Failed to fetch changelog');
  if (!Array.isArray(result.changelog)) {
    throw new ProjectApiError('Failed to fetch changelog: Invalid server response', 'INVALID_RESPONSE');
  }
  return result;
}

/**
 * 4. Project Contributors & Contributions (GET /api/v1/public/contributors)
 */
export async function fetchPublicContributors(signal?: AbortSignal): Promise<ContributorsResponse> {
  const response = await fetchWithTimeout(`${BASE_URL}/contributors`, {
    method: 'GET',
    headers: {
      'x-project-key': PUBLIC_PROJECT_KEY,
    },
    ...(signal ? { signal } : {}),
  });

  const result = await parseJsonResponse<ContributorsResponse>(response, 'Failed to fetch contributors');
  if (!Array.isArray(result.contributors)) {
    throw new ProjectApiError('Failed to fetch contributors: Invalid server response', 'INVALID_RESPONSE');
  }
  return result;
}
