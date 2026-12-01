/**
 * Security Rule Verification Specification (Phase 0 TDD)
 * Documents the 12 adversarial ("Dirty Dozen") test vectors that firestore.rules must reject with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Identity Spoofing on PlayerProfile create',
    operation: 'create',
    path: '/playerProfiles/victim_user',
    auth: { uid: 'attacker_user', email_verified: true },
    payload: { uid: 'victim_user', displayName: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Shadow Field Injection on PlayerProfile create',
    operation: 'create',
    path: '/playerProfiles/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_a', displayName: 'Player A', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Shadow Field Injection on PlayerProfile update',
    operation: 'update',
    path: '/playerProfiles/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { role: 'superadmin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Value Poisoning on favoriteDeck enum',
    operation: 'update',
    path: '/playerProfiles/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { favoriteDeck: 'malicious_deck_value' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'PII Cross-User Read on userPrivate',
    operation: 'get',
    path: '/userPrivate/user_a',
    auth: { uid: 'user_b', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'PII Collection List Scrape on userPrivate',
    operation: 'list',
    path: '/userPrivate',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Unverified Email Write Rejection',
    operation: 'create',
    path: '/playerProfiles/user_unverified',
    auth: { uid: 'user_unverified', email_verified: false },
    payload: { uid: 'user_unverified', displayName: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Client Timestamp Forgery on MatchRecord',
    operation: 'create',
    path: '/matchHistory/match_1',
    auth: { uid: 'user_a', email_verified: true },
    payload: { matchId: 'match_1', userId: 'user_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Immutable createdAt Modification on PlayerProfile',
    operation: 'update',
    path: '/playerProfiles/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'MatchRecord Deletion Attempt to Erase Loss',
    operation: 'delete',
    path: '/matchHistory/match_loss_1',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Orphaned MatchRecord without Existing PlayerProfile',
    operation: 'create',
    path: '/matchHistory/orphan_match',
    auth: { uid: 'ghost_user', email_verified: true },
    payload: { matchId: 'orphan_match', userId: 'ghost_user', mode: '1v1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Oversized Achievements Array Resource Poisoning',
    operation: 'update',
    path: '/playerProfiles/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { achievements: Array.from({ length: 25 }, (_, i) => `ach_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
];
