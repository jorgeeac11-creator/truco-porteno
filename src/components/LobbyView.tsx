import React, { useState } from 'react';
import { Globe, KeyRound, Lock, Play, Plus, Users, WifiOff, X } from 'lucide-react';
import { GameMode } from '../shared/trucoEngine';
import { LANGUAGE_LABELS, LanguageCode, TranslationKey } from '../i18n/translations';
import { PWAInstallButton } from './PWAControls';

export interface PublicRoomSummary {
  code: string;
  name: string;
  mode: GameMode;
  targetPoints: 15 | 30;
  withFlor: boolean;
  isPrivate: boolean;
  status: 'WAITING' | 'IN_GAME';
  playerCount: number;
  maxPlayers: number;
  createdAt: number;
}

interface LobbyViewProps {
  publicRooms: PublicRoomSummary[];
  isOnline: boolean;
  socketConnected: boolean;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onCreateOnlineRoom: (config: {
    name: string;
    mode: GameMode;
    targetPoints: 15 | 30;
    withFlor: boolean;
    isPrivate: boolean;
  }) => void;
  onJoinByCode: (code: string) => void;
  onStartOfflineMatch: (config: {
    mode: GameMode;
    targetPoints: 15 | 30;
    withFlor: boolean;
  }) => void;
  createModalOpen: boolean;
  defaultPrivate: boolean;
  onOpenCreateModal: (isPrivate: boolean) => void;
  onCloseCreateModal: () => void;
  roomError: string | null;
  t: (key: TranslationKey) => string;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  publicRooms,
  isOnline,
  socketConnected,
  language,
  onChangeLanguage,
  onCreateOnlineRoom,
  onJoinByCode,
  onStartOfflineMatch,
  createModalOpen,
  defaultPrivate,
  onOpenCreateModal,
  onCloseCreateModal,
  roomError,
  t,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [joinCode, setJoinCode] = useState('');

  // Quick offline config
  const [offlineMode, setOfflineMode] = useState<GameMode>('1v1');
  const [offlinePoints, setOfflinePoints] = useState<15 | 30>(15);
  const [offlineFlor, setOfflineFlor] = useState(true);

  // Create online room modal form
  const [roomName, setRoomName] = useState('');
  const [roomMode, setRoomMode] = useState<GameMode>('1v1');
  const [roomPoints, setRoomPoints] = useState<15 | 30>(30);
  const [roomFlor, setRoomFlor] = useState(false);
  const [roomPrivate, setRoomPrivate] = useState(defaultPrivate);

  React.useEffect(() => {
    setRoomPrivate(defaultPrivate);
  }, [defaultPrivate, createModalOpen]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    onJoinByCode(cleaned);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateOnlineRoom({
      name: roomName.trim(),
      mode: roomMode,
      targetPoints: roomPoints,
      withFlor: roomFlor,
      isPrivate: roomPrivate,
    });
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 sm:py-10 space-y-12">
      {/* Hero Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-2">
          <div className="space-y-4">
            <div className="text-xs font-medium text-[#c8964b]">
              {t('hero_kicker')}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#f3e9d2] leading-[1.08] tracking-tight max-w-xl">
              {t('hero_title')}
            </h1>
            <p className="text-base text-[#d2c1a3] leading-relaxed max-w-xl">
              {t('hero_subtitle')}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!isOnline || !socketConnected}
                onClick={() => onOpenCreateModal(false)}
                className="quincho-btn-gold inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold active:scale-[0.98] disabled:opacity-50 transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {t('cta_play_online')}
              </button>
              <button
                type="button"
                onClick={() =>
                  onStartOfflineMatch({
                    mode: offlineMode,
                    targetPoints: offlinePoints,
                    withFlor: offlineFlor,
                  })
                }
                className="quincho-btn-mate inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <Play className="w-4 h-4 text-[#f3e9d2]" />
                {t('cta_practice_offline')}
              </button>
            </div>

            {/* Private Room Code Join Bar */}
            <form onSubmit={handleJoinSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-md pt-1">
              <div className="relative flex-1 min-w-[180px]">
                <KeyRound className="w-4 h-4 text-[#a99276] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder={t('join_by_code_placeholder')}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#241a13] border border-[#4a3728] text-sm font-mono text-[#f3e9d2] placeholder:text-[#988267] focus:outline-none focus:border-[#c8964b] shadow-inner"
                />
              </div>
              <button
                type="submit"
                disabled={!isOnline || !socketConnected || joinCode.trim().length < 3}
                className="quincho-btn-leather px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold disabled:opacity-45 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {t('cta_join_code')}
              </button>
            </form>

            {roomError && (
              <p className="text-xs text-rose-300" role="alert">
                {roomError}
              </p>
            )}
          </div>
        </div>

        {/* Right Editorial Image Anchor framed in warm quebracho leather */}
        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#523d2c] min-h-[300px] lg:min-h-[380px] bg-[#2c1f16] shadow-[0_14px_36px_rgba(10,6,3,0.5)]">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_club_banner_1796152472703.jpg"
              alt="Mesa de quincho argentino con baraja española y mate"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full truco-felt flex flex-col items-center justify-center p-8 text-center">
              <span className="font-display text-3xl font-bold text-[#c8964b]">Truco Porteño</span>
              <span className="mt-2 text-sm text-[#f3e9d2]">Baraja Española · 1v1 · 2v2 · 3v3</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1e1610]/92 via-[#1e1610]/25 to-transparent pointer-events-none" />
          <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs text-[#c8964b] font-semibold">Quincho &amp; Club Criollo</div>
              <div className="text-sm text-[#f3e9d2] font-medium mt-0.5">
                Envido · Flor · Truco · Retruco · Vale Cuatro
              </div>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#d6c5a7]">
              {publicRooms.length} {publicRooms.length === 1 ? 'mesa abierta' : 'mesas abiertas'}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Secondary Workspace Toolbar (Language Switcher & Install App — kept out of Top Bar) */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-[#3d2d21]">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#bfa98c]">
          <span>Modalidades: 1v1 · 2v2 · 3v3</span>
          <span aria-hidden="true">/</span>
          <span>Reglamento Oficial Argentino</span>
          {!isOnline && (
            <>
              <span aria-hidden="true">/</span>
              <span className="inline-flex items-center gap-1 text-[#e3b973] font-medium">
                <WifiOff className="w-3.5 h-3.5" /> Sin conexión · Modo Práctica activo
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton label={t('install_app')} />
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#4a3728] bg-[#2c1f16] px-3 py-1.5 shadow-sm">
            <Globe className="w-3.5 h-3.5 text-[#c8964b]" aria-hidden="true" />
            <select
              aria-label="Seleccionar idioma"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="bg-transparent text-xs text-[#f3e9d2] focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                <option key={code} value={code} className="bg-[#2c1f16] text-[#f3e9d2]">
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Split: Public Online Tables + Offline Practice Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Public Online Tables */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
              {t('public_tables')}
            </h2>
            <button
              type="button"
              disabled={!isOnline || !socketConnected}
              onClick={() => onOpenCreateModal(false)}
              className="text-xs font-semibold text-[#c8964b] hover:underline disabled:opacity-40 whitespace-nowrap"
            >
              + Nueva Mesa
            </button>
          </div>

          <div className="quincho-panel rounded-2xl overflow-hidden">
            <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
            <div className="divide-y divide-[#3f2e21]">
              {publicRooms.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm text-[#c4b093]">{t('no_public_tables')}</p>
                  <div className="flex justify-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={!isOnline || !socketConnected}
                      onClick={() => onOpenCreateModal(false)}
                      className="quincho-btn-gold px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 active:scale-[0.98] transition-all"
                    >
                      {t('cta_play_online')}
                    </button>
                    <button
                      type="button"
                      disabled={!isOnline || !socketConnected}
                      onClick={() => onOpenCreateModal(true)}
                      className="quincho-btn-leather inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-50 active:scale-[0.98] transition-all"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#c8964b]" />
                      {t('cta_private_room')}
                    </button>
                  </div>
                </div>
              ) : (
                publicRooms.map((room) => (
                  <div
                    key={room.code}
                    className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#35261b]/70 transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-[#f3e9d2]">{room.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#bca98c]">
                        <span>{room.mode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{room.targetPoints} pts</span>
                        <span aria-hidden="true">·</span>
                        <span>{room.withFlor ? t('with_flor') : t('without_flor')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {room.playerCount}/{room.maxPlayers} {t('players_count')}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={room.status === 'IN_GAME' || room.playerCount >= room.maxPlayers}
                      onClick={() => onJoinByCode(room.code)}
                      className="quincho-btn-leather px-4 py-2 rounded-xl text-xs font-semibold hover:text-[#c8964b] disabled:opacity-45 active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      {room.status === 'IN_GAME' ? t('in_game') : t('join_table')}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Dedicated Offline Practice Configurator */}
        <section className="lg:col-span-5 quincho-panel rounded-2xl overflow-hidden">
          <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
          <div className="p-6 space-y-5">
            <div>
              <div className="text-xs text-[#8fb88b] font-semibold">Sin conexión a internet</div>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#f3e9d2]">
                {t('offline_ready')}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#c4b093] leading-relaxed">
                Entrená en 1v1, 2v2 o 3v3 contra bots de Truco Argentino. Funciona 100% offline y guarda tus logros.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-xs text-[#bca98c] mb-2">Modalidad</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['1v1', '2v2', '3v3'] as GameMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setOfflineMode(m)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        offlineMode === m
                          ? 'quincho-btn-gold border-[#c8964b]'
                          : 'bg-[#211710] text-[#d6c5a7] border-[#453325] hover:border-[#c8964b]/60'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-[#bca98c] mb-2">Puntaje</div>
                  <div className="flex gap-1 p-1 rounded-xl bg-[#211710] border border-[#423123]">
                    {([15, 30] as const).map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setOfflinePoints(pts)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-mono tabular-nums font-medium transition-colors ${
                          offlinePoints === pts
                            ? 'bg-[#3b2a1e] text-[#f3e9d2] shadow-sm'
                            : 'text-[#bca98c] hover:text-[#f3e9d2]'
                        }`}
                      >
                        {pts} pts
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[#bca98c] mb-2">Regla Flor</div>
                  <div className="flex gap-1 p-1 rounded-xl bg-[#211710] border border-[#423123]">
                    {[true, false].map((flag) => (
                      <button
                        key={String(flag)}
                        type="button"
                        onClick={() => setOfflineFlor(flag)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          offlineFlor === flag
                            ? 'bg-[#3b2a1e] text-[#f3e9d2] shadow-sm'
                            : 'text-[#bca98c] hover:text-[#f3e9d2]'
                        }`}
                      >
                        {flag ? t('with_flor') : t('without_flor')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onStartOfflineMatch({
                    mode: offlineMode,
                    targetPoints: offlinePoints,
                    withFlor: offlineFlor,
                  })
                }
                className="quincho-btn-mate w-full py-3 rounded-xl text-sm font-semibold active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                Iniciar Partida Offline ({offlineMode})
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Create Room Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md quincho-panel rounded-2xl overflow-hidden shadow-2xl">
            <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
                  {t('create_room_title')}
                </h2>
                <button
                  type="button"
                  onClick={onCloseCreateModal}
                  className="p-1.5 rounded-lg text-[#bca98c] hover:text-[#f3e9d2] hover:bg-[#38281c]"
                  aria-label={t('cancel')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#bca98c] mb-1.5">
                    {t('room_name_label')}
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    maxLength={40}
                    placeholder={t('room_name_placeholder')}
                    className="w-full rounded-xl bg-[#211710] border border-[#4a3728] px-3.5 py-2.5 text-sm text-[#f3e9d2] placeholder:text-[#927d63] focus:outline-none focus:border-[#c8964b]"
                  />
                </div>

                <div>
                  <div className="text-xs text-[#bca98c] mb-1.5">Modalidad de jugadores</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['1v1', '2v2', '3v3'] as GameMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRoomMode(m)}
                        className={`py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                          roomMode === m
                            ? 'quincho-btn-gold border-[#c8964b]'
                            : 'bg-[#211710] text-[#d6c5a7] border-[#453325]'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5 inline mr-1" />
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-[#bca98c] mb-1.5">Puntaje</div>
                    <div className="flex gap-1 p-1 rounded-xl bg-[#211710] border border-[#453325]">
                      {([15, 30] as const).map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setRoomPoints(pts)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-mono tabular-nums ${
                            roomPoints === pts
                              ? 'bg-[#3b2a1e] text-[#f3e9d2]'
                              : 'text-[#bca98c]'
                          }`}
                        >
                          {pts}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-[#bca98c] mb-1.5">Flor</div>
                    <div className="flex gap-1 p-1 rounded-xl bg-[#211710] border border-[#453325]">
                      {[true, false].map((flag) => (
                        <button
                          key={String(flag)}
                          type="button"
                          onClick={() => setRoomFlor(flag)}
                          className={`flex-1 py-1.5 rounded-lg text-xs ${
                            roomFlor === flag
                              ? 'bg-[#3b2a1e] text-[#f3e9d2]'
                              : 'text-[#bca98c]'
                          }`}
                        >
                          {flag ? 'Con Flor' : 'Sin Flor'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-[#d6c5a7] pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={roomPrivate}
                    onChange={(e) => setRoomPrivate(e.target.checked)}
                    className="accent-[#c8964b] w-4 h-4 rounded"
                  />
                  <span>{t('private_room_toggle')}</span>
                </label>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onCloseCreateModal}
                    className="quincho-btn-leather px-4 py-2.5 rounded-xl text-sm"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    className="quincho-btn-gold flex-1 py-2.5 rounded-xl text-sm font-semibold active:scale-[0.98] transition-all"
                  >
                    {t('create_and_open')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
