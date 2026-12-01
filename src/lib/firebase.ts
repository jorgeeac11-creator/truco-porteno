import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { DeckThemeId, GameMode } from '../shared/trucoEngine';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export interface PlayerProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  country: string;
  favoriteDeck: DeckThemeId;
  elo: number;
  monthlyPoints: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winStreak: number;
  bestStreak: number;
  envidosWon: number;
  trucosWon: number;
  floresWon: number;
  wins1v1: number;
  wins2v2: number;
  wins3v3: number;
  achievements: string[];
  isPublic: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface MatchRecord {
  matchId: string;
  userId: string;
  mode: GameMode;
  targetPoints: 15 | 30;
  isPrivate: boolean;
  isOffline: boolean;
  won: boolean;
  myScore: number;
  oppScore: number;
  envidosWon: number;
  trucosWon: number;
  eloDelta: number;
  opponentSummary: string;
  createdAt?: Timestamp | string;
}

export interface AchievementDef {
  id: string;
  titleKey: string;
  descKey: string;
  badgeCode: string;
}

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  { id: 'first_win', titleKey: 'ach_first_win', descKey: 'ach_first_win_desc', badgeCode: '1E' },
  { id: 'envido_master', titleKey: 'ach_envido', descKey: 'ach_envido_desc', badgeCode: '33' },
  { id: 'streak_3', titleKey: 'ach_streak_3', descKey: 'ach_streak_3_desc', badgeCode: '3X' },
  { id: 'team_2v2', titleKey: 'ach_2v2', descKey: 'ach_2v2_desc', badgeCode: '2V2' },
  { id: 'gallo_3v3', titleKey: 'ach_3v3', descKey: 'ach_3v3_desc', badgeCode: '3V3' },
  { id: 'tutorial_grad', titleKey: 'ach_tutorial', descKey: 'ach_tutorial_desc', badgeCode: 'PRO' },
  { id: 'offline_champ', titleKey: 'ach_offline', descKey: 'ach_offline_desc', badgeCode: 'OFF' },
  { id: 'truco_veteran', titleKey: 'ach_veteran', descKey: 'ach_veteran_desc', badgeCode: '10W' },
];

const LOCAL_PROFILE_KEY = 'truco_porteno_local_profile_v1';
const LOCAL_HISTORY_KEY = 'truco_porteno_local_history_v1';

export function createDefaultGuestProfile(): PlayerProfile {
  return {
    uid: 'local_guest',
    displayName: 'Jugador Porteño',
    photoURL: '',
    country: 'AR',
    favoriteDeck: 'fileteado',
    elo: 1200,
    monthlyPoints: 0,
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestStreak: 0,
    envidosWon: 0,
    trucosWon: 0,
    floresWon: 0,
    wins1v1: 0,
    wins2v2: 0,
    wins3v3: 0,
    achievements: [],
    isPublic: true,
  };
}

export function loadLocalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return createDefaultGuestProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return { ...createDefaultGuestProfile(), ...parsed };
  } catch {
    return createDefaultGuestProfile();
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
}

export function loadLocalMatchHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalMatchHistory(records: MatchRecord[]): void {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(records.slice(0, 40)));
  } catch {
    // ignore
  }
}

function sanitizeDisplayName(name: string | null | undefined): string {
  const clean = (name || 'Jugador').trim().slice(0, 40);
  return clean.length > 0 ? clean : 'Jugador';
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function ensureUserProfile(user: User, preferredLang: 'es' | 'en' | 'pt' | 'it'): Promise<PlayerProfile> {
  const profilePath = `playerProfiles/${user.uid}`;
  const privatePath = `userPrivate/${user.uid}`;

  try {
    const ref = doc(db, 'playerProfiles', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as PlayerProfile;
    }

    const local = loadLocalProfile();
    const initialProfile: PlayerProfile = {
      uid: user.uid,
      displayName: sanitizeDisplayName(user.displayName),
      photoURL: (user.photoURL || '').slice(0, 300),
      country: local.country || 'AR',
      favoriteDeck: local.favoriteDeck || 'fileteado',
      elo: 1200,
      monthlyPoints: 0,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      winStreak: 0,
      bestStreak: 0,
      envidosWon: 0,
      trucosWon: 0,
      floresWon: 0,
      wins1v1: 0,
      wins2v2: 0,
      wins3v3: 0,
      achievements: [],
      isPublic: true,
    };

    await setDoc(ref, {
      ...initialProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const privRef = doc(db, 'userPrivate', user.uid);
    await setDoc(privRef, {
      uid: user.uid,
      email: (user.email || '').slice(0, 160),
      language: preferredLang,
      notificationsEnabled: false,
      soundEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return initialProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${profilePath} | ${privatePath}`);
  }
}

export async function updateProfilePreferences(
  uid: string,
  updates: Partial<Pick<PlayerProfile, 'displayName' | 'country' | 'favoriteDeck' | 'isPublic'>>
): Promise<void> {
  const path = `playerProfiles/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = sanitizeDisplayName(updates.displayName);
    }
    if (updates.country !== undefined) {
      payload.country = updates.country.slice(0, 4).toUpperCase();
    }
    if (updates.favoriteDeck !== undefined) {
      payload.favoriteDeck = updates.favoriteDeck;
    }
    if (updates.isPublic !== undefined) {
      payload.isPublic = Boolean(updates.isPublic);
    }
    await updateDoc(doc(db, 'playerProfiles', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePrivateSettings(
  uid: string,
  updates: { language?: 'es' | 'en' | 'pt' | 'it'; notificationsEnabled?: boolean; soundEnabled?: boolean }
): Promise<void> {
  const path = `userPrivate/${uid}`;
  try {
    await updateDoc(doc(db, 'userPrivate', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unlockProfileAchievement(
  profile: PlayerProfile,
  achievementId: string,
  isAuthenticated: boolean
): Promise<PlayerProfile> {
  if (profile.achievements.includes(achievementId)) return profile;
  const nextAchievements = [...profile.achievements, achievementId].slice(0, 20);
  const updated: PlayerProfile = { ...profile, achievements: nextAchievements };
  saveLocalProfile(updated);

  if (isAuthenticated && auth.currentUser && navigator.onLine) {
    const path = `playerProfiles/${auth.currentUser.uid}`;
    try {
      await updateDoc(doc(db, 'playerProfiles', auth.currentUser.uid), {
        achievements: nextAchievements,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
  return updated;
}

export async function recordCompletedMatch(params: {
  profile: PlayerProfile;
  isAuthenticated: boolean;
  mode: GameMode;
  targetPoints: 15 | 30;
  isPrivate: boolean;
  isOffline: boolean;
  won: boolean;
  myScore: number;
  oppScore: number;
  envidosWon: number;
  trucosWon: number;
  floresWon: number;
  opponentSummary: string;
}): Promise<{ updatedProfile: PlayerProfile; record: MatchRecord; newlyUnlocked: string[] }> {
  const { profile, isAuthenticated } = params;
  const eloDelta = params.won ? (params.isOffline ? 12 : 26) : params.isOffline ? -6 : -16;
  const monthlyGain = params.won ? (params.isOffline ? 35 : 85) : 15;

  const nextElo = Math.max(100, Math.min(4000, profile.elo + eloDelta));
  const nextMonthly = Math.min(100000, profile.monthlyPoints + monthlyGain);
  const nextMatches = profile.matchesPlayed + 1;
  const nextWins = profile.wins + (params.won ? 1 : 0);
  const nextLosses = profile.losses + (params.won ? 0 : 1);
  const nextStreak = params.won ? profile.winStreak + 1 : 0;
  const nextBestStreak = Math.max(profile.bestStreak, nextStreak);
  const nextEnvidos = profile.envidosWon + params.envidosWon;
  const nextTrucos = profile.trucosWon + params.trucosWon;
  const nextFlores = profile.floresWon + params.floresWon;
  const next1v1 = profile.wins1v1 + (params.won && params.mode === '1v1' ? 1 : 0);
  const next2v2 = profile.wins2v2 + (params.won && params.mode === '2v2' ? 1 : 0);
  const next3v3 = profile.wins3v3 + (params.won && params.mode === '3v3' ? 1 : 0);

  const achSet = new Set(profile.achievements);
  const beforeSize = achSet.size;
  if (nextWins >= 1) achSet.add('first_win');
  if (nextEnvidos >= 5) achSet.add('envido_master');
  if (nextBestStreak >= 3) achSet.add('streak_3');
  if (next2v2 >= 1) achSet.add('team_2v2');
  if (next3v3 >= 1) achSet.add('gallo_3v3');
  if (params.isOffline && params.won) achSet.add('offline_champ');
  if (nextWins >= 10) achSet.add('truco_veteran');

  const nextAchievements = Array.from(achSet).slice(0, 20);
  const newlyUnlocked =
    achSet.size > beforeSize
      ? nextAchievements.filter((id) => !profile.achievements.includes(id))
      : [];

  const updatedProfile: PlayerProfile = {
    ...profile,
    elo: nextElo,
    monthlyPoints: nextMonthly,
    matchesPlayed: nextMatches,
    wins: nextWins,
    losses: nextLosses,
    winStreak: nextStreak,
    bestStreak: nextBestStreak,
    envidosWon: nextEnvidos,
    trucosWon: nextTrucos,
    floresWon: nextFlores,
    wins1v1: next1v1,
    wins2v2: next2v2,
    wins3v3: next3v3,
    achievements: nextAchievements,
  };

  const matchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const record: MatchRecord = {
    matchId,
    userId: auth.currentUser?.uid || profile.uid,
    mode: params.mode,
    targetPoints: params.targetPoints,
    isPrivate: params.isPrivate,
    isOffline: params.isOffline,
    won: params.won,
    myScore: Math.min(30, Math.max(0, params.myScore)),
    oppScore: Math.min(30, Math.max(0, params.oppScore)),
    envidosWon: Math.min(50, Math.max(0, params.envidosWon)),
    trucosWon: Math.min(50, Math.max(0, params.trucosWon)),
    eloDelta,
    opponentSummary: params.opponentSummary.slice(0, 80) || 'Mesa de Truco',
    createdAt: new Date().toISOString(),
  };

  saveLocalProfile(updatedProfile);
  const prevHistory = loadLocalMatchHistory();
  saveLocalMatchHistory([record, ...prevHistory]);

  if (isAuthenticated && auth.currentUser && navigator.onLine) {
    const uid = auth.currentUser.uid;
    try {
      await updateDoc(doc(db, 'playerProfiles', uid), {
        elo: nextElo,
        monthlyPoints: nextMonthly,
        matchesPlayed: nextMatches,
        wins: nextWins,
        losses: nextLosses,
        winStreak: nextStreak,
        bestStreak: nextBestStreak,
        envidosWon: nextEnvidos,
        trucosWon: nextTrucos,
        floresWon: nextFlores,
        wins1v1: next1v1,
        wins2v2: next2v2,
        wins3v3: next3v3,
        achievements: nextAchievements,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `playerProfiles/${uid}`);
    }

    try {
      await setDoc(doc(db, 'matchHistory', matchId), {
        ...record,
        userId: uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `matchHistory/${matchId}`);
    }
  }

  return { updatedProfile, record, newlyUnlocked };
}

export async function fetchGlobalLeaderboard(): Promise<PlayerProfile[]> {
  const path = 'playerProfiles';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('monthlyPoints', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PlayerProfile);
  } catch (error) {
    // Fallback if composite index is still building: query where isPublic == true and sort client-side
    try {
      const fallbackQ = query(
        collection(db, path),
        where('isPublic', '==', true),
        limit(50)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => d.data() as PlayerProfile)
        .sort((a, b) => b.monthlyPoints - a.monthlyPoints);
    } catch (innerErr) {
      handleFirestoreError(innerErr ?? error, OperationType.LIST, path);
    }
  }
}

export async function fetchUserMatchHistory(uid: string): Promise<MatchRecord[]> {
  const path = 'matchHistory';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MatchRecord)
      .sort((a, b) => {
        const ta =
          a.createdAt instanceof Timestamp
            ? a.createdAt.toMillis()
            : new Date(String(a.createdAt || 0)).getTime();
        const tb =
          b.createdAt instanceof Timestamp
            ? b.createdAt.toMillis()
            : new Date(String(b.createdAt || 0)).getTime();
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
