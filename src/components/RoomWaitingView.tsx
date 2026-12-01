import React, { useState } from 'react';
import { Check, Copy, Lock, LogOut, Send, Share2 } from 'lucide-react';
import { GameMode, TeamId } from '../shared/trucoEngine';
import { TranslationKey } from '../i18n/translations';
import { TableChatMessage } from './TrucoTable';
import { buildWhatsAppShareUrl } from '../lib/shareAchievement';

export interface ActiveRoomLobby {
  code: string;
  name: string;
  mode: GameMode;
  targetPoints: 15 | 30;
  withFlor: boolean;
  isPrivate: boolean;
  status: 'WAITING' | 'IN_GAME';
  hostSocketId: string;
  maxPlayers: number;
  pausedForReconnect?: boolean;
  members: {
    socketId: string;
    userId: string;
    name: string;
    photoURL?: string;
    seatIndex: number;
    team: TeamId;
    ready: boolean;
    connected?: boolean;
  }[];
  chat: TableChatMessage[];
}

interface RoomWaitingViewProps {
  room: ActiveRoomLobby;
  mySocketId: string;
  onSwitchSeat: (seatIndex: number) => void;
  onStartMatch: (fillWithBots: boolean) => void;
  onSendChat: (text: string) => void;
  onLeave: () => void;
  startError: string | null;
  t: (key: TranslationKey) => string;
}

export const RoomWaitingView: React.FC<RoomWaitingViewProps> = ({
  room,
  mySocketId,
  onSwitchSeat,
  onStartMatch,
  onSendChat,
  onLeave,
  startError,
  t,
}) => {
  const [fillWithBots, setFillWithBots] = useState(true);
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');

  const isHost = room.hostSocketId === mySocketId;
  const inviteLink = `${window.location.origin}/?sala=${room.code}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(inviteLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = chatText.trim();
    if (!cleaned) return;
    onSendChat(cleaned);
    setChatText('');
  };

  const seats = Array.from({ length: room.maxPlayers }, (_, i) => {
    const member = room.members.find((m) => m.seatIndex === i);
    const team: TeamId = i % 2 === 0 ? 'A' : 'B';
    return { seatIndex: i, team, member };
  });

  return (
    <section className="max-w-[1160px] mx-auto px-6 py-8 space-y-6">
      {/* Top Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#433123] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#c8964b]">
            {room.isPrivate && <Lock className="w-3.5 h-3.5" />}
            <span>{room.isPrivate ? 'Sala Privada' : 'Sala Pública'}</span>
            <span aria-hidden="true">·</span>
            <span>{room.mode}</span>
            <span aria-hidden="true">·</span>
            <span>A {room.targetPoints} puntos</span>
            <span aria-hidden="true">·</span>
            <span>{room.withFlor ? t('with_flor') : t('without_flor')}</span>
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#f3e9d2]">
            {room.name}
          </h1>
        </div>

        <button
          type="button"
          onClick={onLeave}
          className="quincho-btn-leather inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium hover:text-[#c8964b]"
        >
          <LogOut className="w-3.5 h-3.5" />
          {t('leave_table')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Invite Panel + Team Seats */}
        <div className="lg:col-span-8 space-y-6">
          {/* Invite Code Card */}
          <div className="quincho-panel rounded-2xl overflow-hidden">
            <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#bfa98c]">{t('room_code')}</div>
                <div className="mt-1 font-mono text-2xl font-bold tracking-widest text-[#c8964b]">
                  {room.code}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="quincho-btn-leather inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold hover:text-[#c8964b]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#9fd19b]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? t('copied') : t('copy_invite')}
                </button>
                <a
                  href={buildWhatsAppShareUrl(
                    `¡Sumate a mi mesa de Truco Argentino (${room.mode})! Código: ${room.code} · Link: ${inviteLink}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="quincho-btn-mate inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>

          {/* Team Seats Assignment Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['A', 'B'] as TeamId[]).map((teamId) => (
              <div
                key={teamId}
                className="quincho-panel rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#433123] pb-2.5">
                  <h2 className="font-display text-lg font-bold text-[#f3e9d2]">
                    {teamId === 'A' ? `Equipo ${t('team_a')}` : `Equipo ${t('team_b')}`}
                  </h2>
                  <span className="text-xs text-[#bfa98c]">
                    {seats.filter((s) => s.team === teamId && s.member).length}/{room.maxPlayers / 2}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {seats
                    .filter((s) => s.team === teamId)
                    .map(({ seatIndex, member }) => (
                      <div
                        key={seatIndex}
                        className="rounded-xl bg-[#211710] border border-[#433123] p-3 flex items-center justify-between gap-3"
                      >
                        {member ? (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#38271b] border border-[#543e2d] flex items-center justify-center text-xs font-semibold text-[#c8964b] shrink-0">
                              {member.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="truncate">
                              <div className="text-sm font-medium text-[#f3e9d2] truncate">
                                {member.name}
                                {member.socketId === mySocketId && (
                                  <span className="ml-1.5 text-xs text-[#c8964b]">(Vos)</span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#bfa98c]">
                                Asiento {seatIndex + 1}
                                {member.socketId === room.hostSocketId ? ' · Anfitrión' : ''}
                                {member.connected === false ? ' · Reconectando...' : ''}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span className="text-xs text-[#9c876c]">
                              Asiento {seatIndex + 1} · {fillWithBots ? 'Bot listo' : 'Libre'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSwitchSeat(seatIndex)}
                              className="text-xs font-medium text-[#c8964b] hover:underline whitespace-nowrap"
                            >
                              Sentarme acá
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>

          {/* Host Start Controls */}
          <div className="quincho-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            {isHost ? (
              <>
                <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#d6c5a7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fillWithBots}
                    onChange={(e) => setFillWithBots(e.target.checked)}
                    className="accent-[#c8964b] w-4 h-4"
                  />
                  <span>{t('fill_with_bots')}</span>
                </label>
                <div className="flex items-center gap-3">
                  {startError && <span className="text-xs text-rose-300">{startError}</span>}
                  <button
                    type="button"
                    onClick={() => onStartMatch(fillWithBots)}
                    className="quincho-btn-gold px-6 py-2.5 rounded-xl text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap"
                  >
                    {t('start_match')}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#bfa98c]">
                Esperando que el anfitrión inicie la partida...
              </p>
            )}
          </div>
        </div>

        {/* Right: Waiting Room Live Chat */}
        <aside className="lg:col-span-4 quincho-panel rounded-2xl flex flex-col h-[430px] overflow-hidden">
          <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
          <div className="p-4 border-b border-[#433123] bg-[#2a1e15]">
            <h2 className="text-sm font-semibold text-[#f3e9d2]">{t('chat_title')}</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {room.chat.map((msg) => (
              <div key={msg.id} className="text-xs leading-relaxed">
                <span className="font-semibold text-[#f3e9d2]">{msg.senderName}: </span>
                <span className="text-[#d6c5a7]">{msg.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="p-3 border-t border-[#433123] bg-[#261b13] flex gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              maxLength={200}
              placeholder={t('chat_placeholder')}
              className="flex-1 min-w-0 rounded-xl bg-[#1e1610] border border-[#4a3728] px-3 py-2 text-xs text-[#f3e9d2] focus:outline-none focus:border-[#c8964b]"
            />
            <button
              type="submit"
              className="quincho-btn-gold px-3 py-2 rounded-xl"
              aria-label={t('send')}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
};
