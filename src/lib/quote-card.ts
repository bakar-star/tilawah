"use client";

/**
 * Generates a calm, high-resolution shareable PNG verse quote card for
 * WhatsApp, Instagram, and messages (Feature #40).
 */
export async function downloadVerseQuoteCard(opts: {
  verseKey: string;
  surahName: string;
  arabicText: string;
  translationEn: string;
  theme?: "emerald" | "linen" | "midnight";
  /** Replaces the default "SURAH … · key" header, e.g. for duas. */
  heading?: string;
  /** File name stem without extension. */
  fileStem?: string;
}) {
  const { verseKey, surahName, arabicText, translationEn, theme = "linen", heading, fileStem } = opts;
  const W = 1080;
  const H = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const palettes = {
    linen: { bg: "#FBF9F4", frame: "#D7C08E", ink: "#1A231E", soft: "#3C4740", accent: "#165B48", gold: "#A37628" },
    emerald: { bg: "#103D30", frame: "#C7A459", ink: "#FAF6EE", soft: "#DCE8E2", accent: "#E0BA6E", gold: "#E0BA6E" },
    midnight: { bg: "#0B110E", frame: "#5B4824", ink: "#F3F0E8", soft: "#C8D0CB", accent: "#2FA380", gold: "#D8AE5E" },
  };
  const p = palettes[theme];

  // Background
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle double architectural frame
  ctx.strokeStyle = p.frame;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.lineWidth = 1;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  // Header citation pill
  ctx.fillStyle = p.gold;
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(heading ?? `SURAH ${surahName.toUpperCase()}  ·  ${verseKey}`, W / 2, 160);

  // Wait for custom web fonts if ready
  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  // Wrap helper
  const wrapText = (
    text: string,
    maxWidth: number,
    font: string,
    lineHeight: number,
    isRtl = false
  ) => {
    ctx.font = font;
    ctx.direction = isRtl ? "rtl" : "ltr";
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return { lines, lineHeight };
  };

  // Arabic verse
  const arFont = `400 ${arabicText.length > 180 ? 44 : arabicText.length > 90 ? 52 : 62}px "UthmanicHafs", "Amiri", serif`;
  const ar = wrapText(arabicText, W - 210, arFont, arabicText.length > 180 ? 86 : 104, true);

  // English translation
  const enFont = `italic 400 ${translationEn.length > 260 ? 28 : 34}px Georgia, serif`;
  const en = wrapText(translationEn, W - 230, enFont, translationEn.length > 260 ? 44 : 52, false);

  const totalH = ar.lines.length * ar.lineHeight + 70 + en.lines.length * en.lineHeight;
  let y = Math.max(240, (H - totalH) / 2 + 40);

  ctx.fillStyle = p.ink;
  ctx.font = arFont;
  ctx.direction = "rtl";
  for (const line of ar.lines) {
    ctx.fillText(line, W / 2, y);
    y += ar.lineHeight;
  }

  // Ornamental divider
  ctx.direction = "ltr";
  ctx.strokeStyle = p.frame;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 90, y - 20);
  ctx.lineTo(W / 2 + 90, y - 20);
  ctx.stroke();

  y += 45;
  ctx.fillStyle = p.soft;
  ctx.font = enFont;
  for (const line of en.lines) {
    ctx.fillText(line, W / 2, y);
    y += en.lineHeight;
  }

  // Footer Brand
  ctx.fillStyle = p.accent;
  ctx.font = "600 26px Georgia, serif";
  ctx.fillText("Tilawah  تلاوة", W / 2, H - 108);
  ctx.fillStyle = p.gold;
  ctx.font = "400 18px system-ui, sans-serif";
  ctx.fillText("Read with clarity. Recite in your Salah.", W / 2, H - 78);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileStem ?? `tilawah-${verseKey.replace(":", "-")}`}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
