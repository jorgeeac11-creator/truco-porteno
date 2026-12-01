export interface SharePayload {
  title: string;
  text: string;
  url?: string;
}

export async function nativeShare(payload: SharePayload): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url || window.location.origin,
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function buildTwitterShareUrl(text: string): string {
  const url = encodeURIComponent(window.location.origin);
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${url}`;
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${window.location.origin}`)}`;
}

export function buildFacebookShareUrl(text: string): string {
  const url = encodeURIComponent(window.location.origin);
  return `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${encodeURIComponent(text)}`;
}

/**
 * Generates a crisp downloadable PNG achievement/victory card via offscreen Canvas
 * so players can share their Truco milestones on Instagram, WhatsApp, or X.
 */
export function downloadAchievementCardPng(params: {
  playerName: string;
  headline: string;
  detail: string;
  elo: number;
  badge: string;
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Baize green gradient background
  const grad = ctx.createRadialGradient(540, 260, 60, 540, 300, 650);
  grad.addColorStop(0, '#165B40');
  grad.addColorStop(1, '#082419');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 600);

  // Mahogany outer frame & brass hairline
  ctx.strokeStyle = '#2A1C15';
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, 1052, 572);

  ctx.strokeStyle = '#D4A048';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 996, 516);

  // Brand header
  ctx.fillStyle = '#D4A048';
  ctx.font = '600 24px Georgia, serif';
  ctx.fillText('TRUCO PORTEÑO · CLUB ARGENTINO', 84, 112);

  // Badge emblem on right
  ctx.fillStyle = '#F9F4E8';
  ctx.fillRect(830, 120, 150, 210);
  ctx.strokeStyle = '#D4A048';
  ctx.lineWidth = 4;
  ctx.strokeRect(830, 120, 150, 210);
  ctx.fillStyle = '#1D4ED8';
  ctx.font = '700 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(params.badge, 905, 240);
  ctx.textAlign = 'left';

  // Main headline
  ctx.fillStyle = '#F5EFE6';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText(params.headline.slice(0, 28), 84, 240);

  // Detail line
  ctx.fillStyle = '#D4C8B8';
  ctx.font = '400 28px system-ui, sans-serif';
  ctx.fillText(params.detail.slice(0, 52), 84, 305);

  // Player & ELO footer
  ctx.fillStyle = '#A69D91';
  ctx.font = '500 24px monospace';
  ctx.fillText(`${params.playerName}  ·  ELO ${params.elo}`, 84, 488);

  const link = document.createElement('a');
  link.download = `truco-porteno-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
