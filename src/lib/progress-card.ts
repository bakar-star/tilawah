"use client";

/** A private, shareable progress card. Shows pages and juz only: no name, no ranking. */
export async function downloadProgressCard(opts: { fractions: number[]; pagesRead: number; title?: string }) {
  const W = 1080, H = 1080;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#103D30"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#C7A459"; ctx.lineWidth = 3; ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.lineWidth = 1; ctx.strokeRect(64, 64, W - 128, H - 128);
  try { await document.fonts?.ready; } catch {}

  ctx.textAlign = "center";
  ctx.fillStyle = "#E0BA6E"; ctx.font = "600 26px system-ui, sans-serif";
  ctx.fillText((opts.title ?? "MY KHATAM JOURNEY").toUpperCase(), W / 2, 150);
  ctx.fillStyle = "#FAF6EE"; ctx.font = "600 120px Georgia, serif";
  ctx.fillText(String(opts.pagesRead), W / 2, 310);
  ctx.fillStyle = "#DCE8E2"; ctx.font = "400 32px Georgia, serif";
  ctx.fillText(`of 604 pages · ${opts.fractions.filter((f) => f >= 1).length} of 30 juz complete`, W / 2, 365);

  // Shelf: 30 spines in 2 rows of 15
  const cols = 15, sw = 50, gap = 10, sh = 220;
  const startX = (W - (cols * sw + (cols - 1) * gap)) / 2;
  opts.fractions.forEach((f, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const x = startX + col * (sw + gap), y = 450 + row * (sh + 60);
    ctx.strokeStyle = "#C7A459"; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, sw, sh);
    ctx.fillStyle = f >= 1 ? "#C7A459" : "#2FA380";
    ctx.globalAlpha = f >= 1 ? 0.9 : 0.75;
    ctx.fillRect(x, y + sh * (1 - f), sw, sh * f);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#DCE8E2"; ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText(String(i + 1), x + sw / 2, y + sh + 26);
  });
  ctx.fillStyle = "#E0BA6E"; ctx.font = "600 26px Georgia, serif";
  ctx.fillText("Tilawah  تلاوة", W / 2, H - 108);

  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "tilawah-progress.png";
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
