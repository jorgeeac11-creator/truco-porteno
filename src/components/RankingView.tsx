import React, { useEffect, useState } from 'react';
import { Bell, BellRing, Trophy, RefreshCw } from 'lucide-react';
import { PlayerProfile, fetchGlobalLeaderboard } from '../lib/firebase';
import { TranslationKey } from '../i18n/translations';
import {
  NotificationSupportStatus,
  getNotificationPermissionStatus,
  requestEventNotifications,
  triggerPushNotification,
} from '../lib/notifications';

interface SpecialEvent {
  id: string;
  title: string;
  subtitle: string;
  startsAt: string;
  mode: string;
  prize: string;
  active: boolean;
}

interface RankingViewProps {
  currentProfile: PlayerProfile;
  t: (key: TranslationKey) => string;
}

export const RankingView: React.FC<RankingViewProps> = ({ currentProfile, t }) => {
  const [leaders, setLeaders] = useState<PlayerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'monthlyPoints' | 'elo' | 'wins'>('monthlyPoints');
  const [events, setEvents] = useState<SpecialEvent[]>([]);
  const [notifStatus, setNotifStatus] = useState<NotificationSupportStatus>(
    getNotificationPermissionStatus()
  );
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const loadRanking = async () => {
    setLoading(true);
    try {
      const list = await fetchGlobalLeaderboard();
      setLeaders(list);
    } catch {
      setLeaders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRanking();
    fetch('/api/events')
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((data) => {
        if (Array.isArray(data.events)) setEvents(data.events);
      })
      .catch(() => {});
  }, []);

  const handleEnableNotifications = async () => {
    const status = await requestEventNotifications();
    setNotifStatus(status);
    if (status === 'granted') {
      await triggerPushNotification(
        'Truco Porteño · Alertas Activadas',
        'Te avisaremos cuando comiencen torneos mensuales, Noches de Pica-Pica y premios de fin de mes.'
      );
      setNotifFeedback('Notificaciones push activadas correctamente.');
    } else if (status === 'denied') {
      setNotifFeedback('El navegador bloqueó las notificaciones. Podés habilitarlas en la configuración del sitio.');
    } else {
      setNotifFeedback('Tu navegador no soporta notificaciones push nativas.');
    }
  };

  const handleTestNotification = async () => {
    const sent = await triggerPushNotification(
      'Copa Porteña de Diciembre · ¡En curso!',
      'Doble puntaje ELO en mesas 1v1 y 2v2 durante las próximas 2 horas.'
    );
    setNotifFeedback(
      sent
        ? 'Notificación de evento enviada.'
        : 'Activá primero el permiso de notificaciones.'
    );
  };

  // Merge local player into view if they haven't synced to Firestore yet
  const mergedLeaders = [...leaders];
  if (
    currentProfile.matchesPlayed > 0 &&
    !mergedLeaders.some((p) => p.uid === currentProfile.uid)
  ) {
    mergedLeaders.push(currentProfile);
  }
  mergedLeaders.sort((a, b) => b[sortBy] - a[sortBy]);

  // Days left in current month
  const now = new Date();
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const daysRemaining = Math.max(1, endOfMonth.getDate() - now.getDate());

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      {/* Header + Sort Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#433123] pb-6">
        <div>
          <div className="text-xs text-[#c8964b] font-semibold">
            Temporada Mensual · Cierra en {daysRemaining} {daysRemaining === 1 ? 'día' : 'días'}
          </div>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#f3e9d2]">
            {t('ranking_title')}
          </h1>
          <p className="mt-2 text-sm text-[#bfa98c] max-w-2xl">{t('ranking_subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#261b13] border border-[#4a3728]">
            {([
              ['monthlyPoints', t('col_monthly')],
              ['elo', t('col_elo')],
              ['wins', t('stat_wins')],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  sortBy === key
                    ? 'quincho-btn-gold'
                    : 'text-[#bfa98c] hover:text-[#f3e9d2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadRanking}
            className="quincho-btn-leather p-2.5 rounded-xl text-[#bfa98c] hover:text-[#f3e9d2]"
            aria-label="Actualizar ranking"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Monthly Prizes Showcase */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { rank: '1° Puesto', text: t('prize_1'), accent: 'text-[#e1b164]' },
          { rank: '2° Puesto', text: t('prize_2'), accent: 'text-[#d9cbb3]' },
          { rank: '3° Puesto', text: t('prize_3'), accent: 'text-[#c8824b]' },
        ].map((prize) => (
          <div
            key={prize.rank}
            className="quincho-panel rounded-2xl p-5 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className={`font-display text-lg font-bold ${prize.accent}`}>
                {prize.rank}
              </span>
              <Trophy className={`w-4 h-4 ${prize.accent}`} aria-hidden="true" />
            </div>
            <p className="text-xs sm:text-sm text-[#d6c5a7] leading-relaxed">{prize.text}</p>
          </div>
        ))}
      </div>

      {/* Leaderboard Table */}
      <div className="quincho-panel rounded-2xl overflow-hidden">
        <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#433123] bg-[#261b13] text-xs text-[#bfa98c]">
                <th className="py-3.5 px-5 font-medium">{t('col_rank')}</th>
                <th className="py-3.5 px-5 font-medium">{t('col_player')}</th>
                <th className="py-3.5 px-5 font-medium text-right">{t('col_monthly')}</th>
                <th className="py-3.5 px-5 font-medium text-right">{t('col_elo')}</th>
                <th className="py-3.5 px-5 font-medium text-right">{t('col_winrate')}</th>
                <th className="py-3.5 px-5 font-medium text-right">{t('col_streak')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3f2e21] text-sm">
              {loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#bfa98c]">
                    Cargando clasificación global...
                  </td>
                </tr>
              )}
              {!loading && mergedLeaders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#bfa98c]">
                    Iniciá sesión con Google y completá tu primera partida para inaugurar el Ranking Global del mes.
                  </td>
                </tr>
              )}
              {!loading &&
                mergedLeaders.map((player, index) => {
                  const winRate =
                    player.matchesPlayed > 0
                      ? Math.round((player.wins / player.matchesPlayed) * 100)
                      : 0;
                  const isMe = player.uid === currentProfile.uid;
                  return (
                    <tr
                      key={player.uid}
                      className={isMe ? 'bg-[#38271b]' : 'hover:bg-[#332419]/75 transition-colors'}
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-xs font-semibold text-[#c8964b]">
                        #{index + 1}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#3a2a1d] border border-[#5a4230] flex items-center justify-center text-xs font-semibold text-[#f3e9d2] overflow-hidden shrink-0">
                            {player.photoURL ? (
                              <img
                                src={player.photoURL}
                                alt={player.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              player.displayName.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-[#f3e9d2]">
                              {player.displayName}
                              {isMe && <span className="ml-2 text-xs text-[#c8964b]">(Vos)</span>}
                            </div>
                            <div className="text-xs text-[#bfa98c]">
                              {player.country} · {player.matchesPlayed} partidas
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-[#f3e9d2]">
                        {player.monthlyPoints}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#d6c5a7]">
                        {player.elo}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#d6c5a7]">
                        {player.wins} ({winRate}%)
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#bfa98c]">
                        {player.bestStreak}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Special Events & Push Notifications Hub */}
      <div className="quincho-panel rounded-2xl overflow-hidden">
        <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
        <div className="p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#433123] pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">{t('events_title')}</h2>
              <p className="text-xs text-[#bfa98c] mt-1">
                Activá alertas push para enterarte al instante cuando abren los torneos con premios.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleEnableNotifications}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  notifStatus === 'granted'
                    ? 'quincho-btn-mate'
                    : 'quincho-btn-gold active:scale-[0.98]'
                }`}
              >
                {notifStatus === 'granted' ? (
                  <BellRing className="w-3.5 h-3.5" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                {notifStatus === 'granted' ? t('notifications_enabled') : t('notifications_enable')}
              </button>
              {notifStatus === 'granted' && (
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="quincho-btn-leather px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap"
                >
                  {t('notifications_test')}
                </button>
              )}
            </div>
          </div>

          {notifFeedback && (
            <div className="text-xs text-[#e1b164]">{notifFeedback}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl bg-[#221811] border border-[#433123] p-4 space-y-2"
              >
                <div className="text-xs text-[#c8964b]">
                  {ev.active ? 'En curso ahora' : 'Próximo evento'} · {ev.mode}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#f3e9d2]">{ev.title}</h3>
                <p className="text-xs text-[#bfa98c]">{ev.subtitle}</p>
                <div className="pt-2 border-t border-[#3b2b1f] text-xs text-[#d6c5a7]">
                  Premio: {ev.prize}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
