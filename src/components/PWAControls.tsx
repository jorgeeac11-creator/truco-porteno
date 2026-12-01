import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ label: string }> = ({ label }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="quincho-btn-leather inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium hover:text-[#c8964b] transition-all whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="quincho-btn-leather inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium hover:text-[#c8964b] transition-all whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          {label} (iOS)
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm quincho-panel rounded-2xl overflow-hidden shadow-2xl">
              <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
              <div className="p-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#f3e9d2]">Instalar en iPhone / iPad</h3>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    className="p-1 text-[#bca98c] hover:text-[#f3e9d2]"
                    aria-label="Cerrar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="mt-3 text-sm text-[#d6c5a7] leading-relaxed">
                  1. Tocá el botón <strong>Compartir</strong> en la barra de Safari.
                  <br />
                  2. Deslizá y elegí <strong>Agregar a inicio</strong> para jugar incluso sin internet.
                </p>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="quincho-btn-gold mt-5 w-full rounded-xl py-2.5 text-sm font-semibold transition-all"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ text: string }> = ({ text }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-xl border border-[#c8964b]/50 bg-[#2c1f16] px-3.5 py-2 text-xs font-medium text-[#f3e9d2] shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-[#c8964b] shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
};
