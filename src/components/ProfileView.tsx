import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Download, Globe, LogIn, LogOut, Share2 } from 'lucide-react';
import {
  ACHIEVEMENTS_CATALOG,
  MatchRecord,
  PlayerProfile,
  fetchUserMatchHistory,
  loadLocalMatchHistory,
} from '../lib/firebase';
import { LANGUAGE_LABELS, LanguageCode, TranslationKey } from '../i18n/translations';
import {
  buildFacebookShareUrl,
  buildTwitterShareUrl,
  buildWhatsAppShareUrl,
  downloadAchievementCardPng,
  nativeShare,
} from '../lib/shareAchievement';
import { PWAInstallButton } from './PWAControls';

interface ProfileViewProps {
  user: User | null;
  profile: PlayerProfile;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (updates: { displayName: string; country: string }) => Promise<void>;
  t: (key: TranslationKey) => string;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  profile,
  language,
  onChangeLanguage,
  onSignIn,
  onSignOut,
  onSaveProfile,
  t,
}) => {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [countryInput, setCountryInput] = useState(profile.country);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<MatchRecord[]>(loadLocalMatchHistory());
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(profile.displayName);
    setCountryInput(profile.country);
  }, [profile.displayName, profile.country]);

  useEffect(() => {
    if (user && navigator.onLine) {
      fetchUserMatchHistory(user.uid)
        .then((remote) => {
          if (remote.length > 0) setHistory(remote);
        })
        .catch(() => {});
    } else {
      setHistory(loadLocalMatchHistory());
    }
  }, [user, profile.matchesPlayed]);

  const winRate =
    profile.matchesPlayed > 0
      ? Math.round((profile.wins / profile.matchesPlayed) * 100)
      : 0;

  const totalModeWins = Math.max(1, profile.wins1v1 + profile.wins2v2 + profile.wins3v3);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveProfile({
        displayName: nameInput.trim() || 'Jugador Porteño',
        country: countryInput.trim().toUpperCase().slice(0, 3) || 'AR',
      });
      setSavedMsg('Perfil actualizado.');
    } finally {
      setSaving(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.'
      );
    }
  };

  const shareSummary = `Mi perfil en Truco Porteño: ${profile.wins} victorias (${winRate}% win rate), ELO ${profile.elo} y ${profile.achievements.length} logros desbloqueados.`;

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      {/* Profile Header & Auth Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#433123] pb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#35261b] border-2 border-[#c8964b]/65 flex items-center justify-center text-xl font-display font-bold text-[#c8964b] overflow-hidden shrink-0 shadow-md">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              profile.displayName.slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#f3e9d2]">
              {profile.displayName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#bfa98c]">
              <span>{profile.country}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#c8964b]">ELO {profile.elo}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{profile.monthlyPoints} pts mes</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton label={t('install_app')} />
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="quincho-btn-leather inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('sign_out')}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="quincho-btn-gold inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              {t('sign_in_google')}
            </button>
          )}
        </div>
      </div>

      {!user && (
        <div className="quincho-panel rounded-xl px-5 py-4 text-xs sm:text-sm text-[#d6c5a7]">
          {t('guest_notice')}
          {authError && <div className="mt-2 text-rose-300">{authError}</div>}
        </div>
      )}

      {/* Detailed Victory Statistics KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: t('stat_matches'), value: profile.matchesPlayed },
          { label: t('stat_wins'), value: profile.wins },
          { label: t('stat_winrate'), value: `${winRate}%` },
          { label: t('stat_best_streak'), value: profile.bestStreak },
          { label: t('stat_envidos'), value: profile.envidosWon },
          { label: t('stat_trucos'), value: profile.trucosWon },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="quincho-panel rounded-xl p-4"
          >
            <div className="text-xs text-[#bfa98c]">{kpi.label}</div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#f3e9d2]">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Mode Breakdown + Editable Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 quincho-panel rounded-2xl overflow-hidden">
          <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
          <div className="p-6 space-y-5">
            <h2 className="font-display text-xl font-bold text-[#f3e9d2]">
              Victorias por Modalidad
            </h2>
            <div className="space-y-4">
              {[
                { label: '1 vs 1 (Mano a Mano)', count: profile.wins1v1 },
                { label: '2 vs 2 (Parejas)', count: profile.wins2v2 },
                { label: '3 vs 3 (Pica-Pica)', count: profile.wins3v3 },
              ].map((row) => {
                const pct = Math.round((row.count / totalModeWins) * 100);
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#d6c5a7]">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#f3e9d2] font-semibold">
                        {row.count} victorias
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#1e1610] border border-[#3e2e21] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#3d5a3b] via-[#c8964b] to-[#dfb068] rounded-full transition-all duration-300"
                        style={{ width: `${row.count === 0 ? 0 : Math.max(8, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Share Profile Social Actions */}
            <div className="pt-5 border-t border-[#433123] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#bfa98c]">Compartí tus estadísticas y logros:</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => nativeShare({ title: 'Truco Porteño', text: shareSummary })}
                  className="quincho-btn-leather inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Compartir
                </button>
                <a
                  href={buildWhatsAppShareUrl(shareSummary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="quincho-btn-leather px-3 py-1.5 rounded-xl text-xs font-medium hover:border-[#6ea36a]"
                >
                  WhatsApp
                </a>
                <a
                  href={buildTwitterShareUrl(shareSummary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="quincho-btn-leather px-3 py-1.5 rounded-xl text-xs font-medium"
                >
                  X
                </a>
                <a
                  href={buildFacebookShareUrl(shareSummary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="quincho-btn-leather px-3 py-1.5 rounded-xl text-xs font-medium"
                >
                  Facebook
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Identity & Multilingual Settings */}
        <div className="lg:col-span-5 quincho-panel rounded-2xl overflow-hidden">
          <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
          <div className="p-6 space-y-6">
            <form onSubmit={handleSave} className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#f3e9d2]">
                Datos del Jugador
              </h2>
              <div>
                <label className="block text-xs text-[#bfa98c] mb-1.5">Nombre en mesa</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={40}
                  className="w-full rounded-xl bg-[#211710] border border-[#4a3728] px-3.5 py-2 text-sm text-[#f3e9d2] focus:outline-none focus:border-[#c8964b]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#bfa98c] mb-1.5">País (código ISO)</label>
                <input
                  type="text"
                  value={countryInput}
                  onChange={(e) => setCountryInput(e.target.value.toUpperCase())}
                  maxLength={3}
                  className="w-28 rounded-xl bg-[#211710] border border-[#4a3728] px-3.5 py-2 text-sm font-mono text-[#f3e9d2] focus:outline-none focus:border-[#c8964b]"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="quincho-btn-gold px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar Cambios'}
                </button>
                {savedMsg && <span className="text-xs text-[#9fd19b]">{savedMsg}</span>}
              </div>
            </form>

            <div className="pt-5 border-t border-[#433123] space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#d6c5a7]">
                <Globe className="w-4 h-4 text-[#c8964b]" />
                Idioma de la Interfaz (Multilingüe)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLanguage(code)}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors text-left ${
                      language === code
                        ? 'bg-[#38271b] border-[#c8964b] text-[#f0c77c]'
                        : 'bg-[#211710] border-[#433123] text-[#bfa98c] hover:text-[#f3e9d2]'
                    }`}
                  >
                    {LANGUAGE_LABELS[code]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Achievements Showcase with Individual Share / Download */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
            {t('achievements_title')}
          </h2>
          <span className="font-mono tabular-nums text-xs text-[#bfa98c]">
            {profile.achievements.length}/{ACHIEVEMENTS_CATALOG.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ACHIEVEMENTS_CATALOG.map((ach) => {
            const unlocked = profile.achievements.includes(ach.id);
            const title = t(ach.titleKey as TranslationKey);
            const desc = t(ach.descKey as TranslationKey);
            return (
              <div
                key={ach.id}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                  unlocked
                    ? 'quincho-panel !border-[#c8964b]/65'
                    : 'bg-[#231912] border-[#3d2d21] opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#f3e9d2]">{title}</h3>
                    <p className="mt-1 text-xs text-[#bfa98c] leading-relaxed">{desc}</p>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold shrink-0 ${
                      unlocked ? 'text-[#c8964b]' : 'text-[#826e55]'
                    }`}
                  >
                    {ach.badgeCode}
                  </span>
                </div>

                {unlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadAchievementCardPng({
                        playerName: profile.displayName,
                        headline: title,
                        detail: desc,
                        elo: profile.elo,
                        badge: ach.badgeCode,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs text-[#c8964b] hover:underline self-start"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('download_card')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Match History Table */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
          {t('history_title')}
        </h2>
        <div className="quincho-panel rounded-2xl overflow-hidden">
          <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
          {history.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#bfa98c]">{t('no_history')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#433123] bg-[#261b13] text-xs text-[#bfa98c]">
                    <th className="py-3 px-5 font-medium">Resultado</th>
                    <th className="py-3 px-5 font-medium">Modo</th>
                    <th className="py-3 px-5 font-medium">Mesa</th>
                    <th className="py-3 px-5 font-medium text-right">Marcador</th>
                    <th className="py-3 px-5 font-medium text-right">ELO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3f2e21]">
                  {history.slice(0, 12).map((item) => (
                    <tr key={item.matchId} className="hover:bg-[#332419]/65 transition-colors">
                      <td className="py-3 px-5 font-medium">
                        <span className={item.won ? 'text-[#9fd19b]' : 'text-rose-300'}>
                          {item.won ? t('victory') : t('defeat')}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-[#d6c5a7]">
                        {item.mode} · {item.isOffline ? 'Offline' : item.isPrivate ? 'Privada' : 'Pública'}
                      </td>
                      <td className="py-3 px-5 text-[#bfa98c]">{item.opponentSummary}</td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-[#f3e9d2]">
                        {item.myScore} - {item.oppScore}
                      </td>
                      <td
                        className={`py-3 px-5 text-right font-mono tabular-nums ${
                          item.eloDelta >= 0 ? 'text-[#9fd19b]' : 'text-rose-300'
                        }`}
                      >
                        {item.eloDelta >= 0 ? `+${item.eloDelta}` : item.eloDelta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
