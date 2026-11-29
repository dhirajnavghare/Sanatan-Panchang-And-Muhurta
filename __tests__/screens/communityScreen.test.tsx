import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react-native';
import CommunityScreen from '@/app/(tabs)/community';
import { LanguageProvider } from '@/src/core/i18n/LanguageContext';
import { TourProvider } from '@/src/services/appTourContext';
import { ContextualHelpModal } from '@/src/components/ContextualHelpModal';

describe('Community / Project Hub Screen Tests', () => {
  const originalFetch = globalThis.fetch;

  const renderCommunity = async () => {
    const utils = await render(
      <LanguageProvider>
        <TourProvider>
          <CommunityScreen />
          <ContextualHelpModal />
        </TourProvider>
      </LanguageProvider>
    );
    await waitFor(() => {
      expect(screen.getByTestId('community-hero-card')).toBeTruthy();
      expect(screen.queryByTestId('changelog-refresh-btn') || screen.queryByTestId('changelog-error-card')).toBeTruthy();
    });
    return utils;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(async () => {
    await cleanup();
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('loads and displays releases changelog and contributors on mount', async () => {
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('changelog')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            releases_count: 1,
            changelog: [
              {
                id: 42,
                title: 'v2.0 Interactive App Tour',
                description: 'Full 7-tab interactive guided onboarding',
                completed_at: '2026-11-28T00:00:00Z',
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          total_contributors: 1,
          contributors: [
            {
              id: 7,
              user_id: 7,
              name: 'Dhiraj Navghare',
              role_in_project: 'Project Lead',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 24,
                stories_completed: 24,
                story_points_completed: 60,
                issues_assigned: 18,
                issues_resolved: 18,
                issues_reported: 5,
              },
            },
          ],
        }),
      };
    });

    await renderCommunity();

    await waitFor(() => {
      expect(screen.getByText('v2.0 Interactive App Tour')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('community-segment-contributors'));

    await waitFor(() => {
      expect(screen.getByText('Dhiraj Navghare')).toBeTruthy();
    });
  });

  it('displays bilingual offline error UI and recovers cleanly on Retry', async () => {
    let failMode = true;
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (failMode) {
        throw new TypeError('Network request failed');
      }
      if (String(url).includes('changelog')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            releases_count: 1,
            changelog: [{ id: 10, title: 'Recovered Release', description: 'OK', completed_at: '2026-11-28' }],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, total_contributors: 0, contributors: [] }),
      };
    });

    await renderCommunity();

    await waitFor(() => {
      expect(screen.getByTestId('changelog-error-card')).toBeTruthy();
    });

    failMode = false;
    await fireEvent.press(screen.getByTestId('changelog-retry-btn'));

    await waitFor(() => {
      expect(screen.getByText('Recovered Release')).toBeTruthy();
    });
  });

  it('validates and submits user feedback and issue reports with email checks', async () => {
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('changelog')) {
        return { ok: true, status: 200, json: async () => ({ success: true, releases_count: 0, changelog: [] }) };
      }
      if (String(url).includes('contributors')) {
        return { ok: true, status: 200, json: async () => ({ success: true, total_contributors: 0, contributors: [] }) };
      }
      if (String(url).includes('feedback')) {
        return { ok: true, status: 200, json: async () => ({ success: true, feedbackId: 505 }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, issueId: 808 }) };
    });

    await renderCommunity();

    // Switch to Feedback tab
    await fireEvent.press(screen.getByTestId('community-segment-feedback'));

    await waitFor(() => {
      expect(screen.getByTestId('feedback-submit-btn')).toBeTruthy();
    });

    // Empty message validation
    await fireEvent.press(screen.getByTestId('feedback-submit-btn'));
    expect(screen.getByTestId('feedback-validation-error')).toBeTruthy();

    // Invalid email validation
    await fireEvent.changeText(screen.getByTestId('feedback-message-input'), 'Love the daily Panchang alerts!');
    await fireEvent.changeText(screen.getByTestId('feedback-email-input'), 'not-an-email');
    await fireEvent.press(screen.getByTestId('feedback-submit-btn'));
    expect(screen.getByTestId('feedback-validation-error')).toBeTruthy();

    // Select star rating, category, valid email & submit
    await fireEvent.press(screen.getByTestId('feedback-star-4'));
    await fireEvent.press(screen.getByTestId('feedback-category-praise'));
    await fireEvent.changeText(screen.getByTestId('feedback-email-input'), 'sadhak@sanatan.cc');
    await fireEvent.press(screen.getByTestId('feedback-submit-btn'));

    await waitFor(() => {
      expect(screen.queryByTestId('feedback-validation-error')).toBeNull();
      expect(Alert.alert).toHaveBeenCalled();
    });

    // Switch to Issues tab and validate & submit issue
    await fireEvent.press(screen.getByTestId('community-segment-issues'));

    await waitFor(() => {
      expect(screen.getByTestId('issue-submit-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('issue-submit-btn'));
    expect(screen.getByTestId('issue-validation-error')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('issue-title-input'), 'Panchang check');
    await fireEvent.changeText(screen.getByTestId('issue-description-input'), 'Verify sunset edge case');
    await fireEvent.changeText(screen.getByTestId('issue-email-input'), 'qa@sanatan.cc');
    await fireEvent.press(screen.getByTestId('issue-severity-high'));
    await fireEvent.press(screen.getByTestId('issue-submit-btn'));

    await waitFor(() => {
      expect(screen.queryByTestId('issue-validation-error')).toBeNull();
    });
  });

  it('opens contextual help modal for Community tab', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, releases_count: 0, changelog: [], total_contributors: 0, contributors: [] }),
    });

    await renderCommunity();

    await fireEvent.press(screen.getByTestId('community-help-btn'));

    expect(screen.getByTestId('contextual-help-modal')).toBeTruthy();
  });

  it('allows submitting feedback with optional email left blank and falls back to initials on broken avatar URL', async () => {
    const capturedBodies: Record<string, unknown>[] = [];
    globalThis.fetch = jest.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).includes('changelog')) {
        return { ok: true, status: 200, json: async () => ({ success: true, releases_count: 0, changelog: [] }) };
      }
      if (String(url).includes('contributors')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            total_contributors: 1,
            contributors: [
              {
                id: 99,
                user_id: 99,
                name: 'Raghavendra Kulkarni',
                avatar_url: 'https://invalid.example.com/missing.png',
                role_in_project: 'Contributor',
                joined_at: '2026-01-10T00:00:00Z',
                contributions: {
                  stories_assigned: 2,
                  stories_completed: 2,
                  story_points_completed: 6,
                  issues_assigned: 1,
                  issues_resolved: 1,
                  issues_reported: 1,
                },
              },
            ],
          }),
        };
      }
      if (String(url).includes('feedback') && init?.body) {
        capturedBodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return { ok: true, status: 200, json: async () => ({ success: true, feedbackId: 777 }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    await renderCommunity();

    // Verify broken avatar falls back to initials cleanly
    await fireEvent.press(screen.getByTestId('community-segment-contributors'));
    await waitFor(() => {
      expect(screen.getByText('Raghavendra Kulkarni')).toBeTruthy();
    });
    const avatarImg = screen.getByLabelText('Raghavendra Kulkarni');
    await fireEvent(avatarImg, 'error', { nativeEvent: { error: '404' } });
    expect(screen.getByText('RK')).toBeTruthy();

    // Switch to Feedback tab and submit without optional email
    await fireEvent.press(screen.getByTestId('community-segment-feedback'));
    await waitFor(() => {
      expect(screen.getByTestId('feedback-submit-btn')).toBeTruthy();
    });
    await fireEvent.changeText(
      screen.getByTestId('feedback-message-input'),
      'Offline Ekadashi timing is super helpful!'
    );
    await fireEvent.press(screen.getByTestId('feedback-submit-btn'));

    await waitFor(() => {
      expect(screen.queryByTestId('feedback-validation-error')).toBeNull();
      expect(screen.getByText(/#777/)).toBeTruthy();
    });
    expect(capturedBodies).toHaveLength(1);
    expect('user_email' in capturedBodies[0]).toBe(false);
  });

  it('sorts contributors from highest to lowest by total contribution (stories done + resolved + reported)', async () => {
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('changelog')) {
        return { ok: true, status: 200, json: async () => ({ success: true, releases_count: 0, changelog: [] }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          total_contributors: 3,
          contributors: [
            {
              id: 101,
              user_id: 101,
              name: 'Low Contributor',
              role_in_project: 'tester',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 2,
                stories_completed: 1, // 1 + 2 + 1 = 4
                story_points_completed: 99,
                issues_assigned: 2,
                issues_resolved: 2,
                issues_reported: 1,
              },
            },
            {
              id: 102,
              user_id: 102,
              name: 'Top Contributor',
              role_in_project: 'lead',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 10,
                stories_completed: 10, // 10 + 8 + 7 = 25
                story_points_completed: 20,
                issues_assigned: 8,
                issues_resolved: 8,
                issues_reported: 7,
              },
            },
            {
              id: 103,
              user_id: 103,
              name: 'Mid Contributor',
              role_in_project: 'developer',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 6,
                stories_completed: 5, // 5 + 4 + 3 = 12
                story_points_completed: 15,
                issues_assigned: 4,
                issues_resolved: 4,
                issues_reported: 3,
              },
            },
          ],
        }),
      };
    });

    await renderCommunity();
    await fireEvent.press(screen.getByTestId('community-segment-contributors'));

    await waitFor(() => {
      const cards = screen.getAllByTestId(/^contributor-card-/);
      expect(cards.map((card) => card.props.testID)).toEqual([
        'contributor-card-102',
        'contributor-card-103',
        'contributor-card-101',
      ]);
    });
  });

  it('shows only Reported stat for tester role and ranks testers solely by issues_reported', async () => {
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('changelog')) {
        return { ok: true, status: 200, json: async () => ({ success: true, releases_count: 0, changelog: [] }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          total_contributors: 2,
          contributors: [
            {
              id: 201,
              user_id: 201,
              name: 'QA Tester One',
              role_in_project: 'tester',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 10,
                stories_completed: 10, // ignored for tester
                story_points_completed: 30, // ignored for tester
                issues_assigned: 5,
                issues_resolved: 5, // ignored for tester
                issues_reported: 2, // tester total = 2
              },
            },
            {
              id: 202,
              user_id: 202,
              name: 'QA Tester Two',
              role_in_project: 'tester',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 0,
                stories_completed: 0,
                story_points_completed: 0,
                issues_assigned: 0,
                issues_resolved: 0,
                issues_reported: 9, // tester total = 9
              },
            },
          ],
        }),
      };
    });

    await renderCommunity();
    await fireEvent.press(screen.getByTestId('community-segment-contributors'));

    await waitFor(() => {
      const cards = screen.getAllByTestId(/^contributor-card-/);
      expect(cards.map((card) => card.props.testID)).toEqual([
        'contributor-card-202',
        'contributor-card-201',
      ]);
    });

    // Only Reported field should be rendered for testers
    expect(screen.getAllByText(/रिपोर्ट|Reported/)).toHaveLength(2);
    expect(screen.queryByText(/कहानियां पूर्ण|Stories Done/)).toBeNull();
    expect(screen.queryByText(/स्टोरी पॉइंट्स|Story Pts/)).toBeNull();
    expect(screen.queryByText(/समस्या हल|Resolved/)).toBeNull();
  });

  it('groups zero-contribution members separately at the bottom under Future Contributors', async () => {
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('changelog')) {
        return { ok: true, status: 200, json: async () => ({ success: true, releases_count: 0, changelog: [] }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          total_contributors: 3,
          contributors: [
            {
              id: 301,
              user_id: 301,
              name: 'New Developer',
              role_in_project: 'developer',
              joined_at: '2026-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 1,
                stories_completed: 0,
                story_points_completed: 0,
                issues_assigned: 0,
                issues_resolved: 0,
                issues_reported: 0,
              },
            },
            {
              id: 302,
              user_id: 302,
              name: 'Active Contributor',
              role_in_project: 'developer',
              joined_at: '2025-01-01T00:00:00Z',
              contributions: {
                stories_assigned: 4,
                stories_completed: 4,
                story_points_completed: 10,
                issues_assigned: 1,
                issues_resolved: 1,
                issues_reported: 0,
              },
            },
            {
              id: 303,
              user_id: 303,
              name: 'Zero Reported Tester',
              role_in_project: 'tester',
              joined_at: '2026-02-01T00:00:00Z',
              contributions: {
                stories_assigned: 2,
                stories_completed: 2, // ignored for tester -> total = 0
                story_points_completed: 5,
                issues_assigned: 1,
                issues_resolved: 1, // ignored for tester -> total = 0
                issues_reported: 0,
              },
            },
          ],
        }),
      };
    });

    await renderCommunity();
    await fireEvent.press(screen.getByTestId('community-segment-contributors'));

    await waitFor(() => {
      expect(screen.getByTestId('future-contributors-section')).toBeTruthy();
      expect(screen.getByTestId('future-contributors-heading')).toBeTruthy();
      const cards = screen.getAllByTestId(/^contributor-card-/);
      expect(cards.map((card) => card.props.testID)).toEqual([
        'contributor-card-302',
        'contributor-card-301',
        'contributor-card-303',
      ]);
    });
  });
});
