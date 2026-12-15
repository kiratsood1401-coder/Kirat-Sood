import type {
  ArtworkSource,
  CardDesignOptions,
  ElementId,
  PokemonAvatarId,
} from '../types/pokeverse';
import { getElement } from '../data/elements';
import { getPokemonAvatar } from '../data/avatars';
import { extractVisitorNumber } from './storage';
import { resolveActiveArtworkUrl } from '../components/TradingCard';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${src}`));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): void {
  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      lineCount++;
      line = words[i];
      if (lineCount >= maxLines - 1) {
        const remaining = [line, ...words.slice(i + 1)].join(' ');
        let clipped = remaining;
        while (ctx.measureText(`${clipped}...`).width > maxWidth && clipped.length > 3) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(clipped === remaining ? clipped : `${clipped}...`, x, y + lineCount * lineHeight);
        return;
      }
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, y + lineCount * lineHeight);
  }
}

export interface ExportCardParams {
  creatorName: string;
  nickname?: string;
  element: ElementId;
  serialNumber: string;
  originalPhotoDataUrl: string | null;
  generatedArtworkDataUrl: string | null;
  pokemonAvatarId: PokemonAvatarId | null;
  activeArtworkSource: ArtworkSource;
  design: CardDesignOptions;
}

/**
 * Renders the collectible trading card front + below-card DPSG/PokéVerse attribution strip
 * as a crisp high-resolution PNG and downloads it to the visitor's device.
 */
export async function downloadTradingCardPng(params: ExportCardParams): Promise<string> {
  const el = getElement(params.element);
  const avatar = getPokemonAvatar(params.pokemonAvatarId);
  const visitorNumber = extractVisitorNumber(params.serialNumber);
  const displayName = params.creatorName.trim() || 'Young Creator';
  const displayNickname = params.nickname?.trim() || `${el.shortTag} Apprentice`;

  const { imageUrl, sourceLabel } = resolveActiveArtworkUrl({
    originalPhotoDataUrl: params.originalPhotoDataUrl,
    generatedArtworkDataUrl: params.generatedArtworkDataUrl,
    pokemonAvatarId: params.pokemonAvatarId,
    activeArtworkSource: params.activeArtworkSource,
  });

  const canvasW = 860;
  const pad = 40;
  const cardW = canvasW - pad * 2; // 780
  const cardH = Math.round((cardW * 7) / 5); // 1092
  const stripGap = 24;
  const stripH = 112;
  const canvasH = pad + cardH + stripGap + stripH + pad; // 1308

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  // Soft workshop sheet background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Outer card frame
  const cardX = pad;
  const cardY = pad;
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.fillStyle = params.design.frameColor || el.primaryHex;
  ctx.fill();
  ctx.restore();

  // Inner card face
  const inset = 24;
  const innerX = cardX + inset;
  const innerY = cardY + inset;
  const innerW = cardW - inset * 2;
  const innerH = cardH - inset * 2;

  ctx.save();
  drawRoundedRect(ctx, innerX, innerY, innerW, innerH, 24);
  ctx.fillStyle = params.design.bgColor || el.surfaceHex;
  ctx.fill();
  ctx.clip();

  // Top gradient bar
  const topGrad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY);
  topGrad.addColorStop(0, el.primaryHex);
  topGrad.addColorStop(1, el.secondaryHex);
  ctx.fillStyle = topGrad;
  ctx.fillRect(innerX, innerY, innerW, 12);

  // Header: Nickname, Name, HP Badge
  const contentPad = 36;
  const headerY = innerY + 42;
  const hpBadgeW = 148;
  const hpBadgeH = 54;
  const hpBadgeX = innerX + innerW - contentPad - hpBadgeW;

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  drawRoundedRect(ctx, hpBadgeX, headerY, hpBadgeW, hpBadgeH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${el.emoji} HP ${el.baseHp}`, hpBadgeX + hpBadgeW / 2, headerY + hpBadgeH / 2);

  const textAreaW = innerW - contentPad * 2 - hpBadgeW - 18;
  const align = params.design.nameAlign;
  const textX =
    align === 'center'
      ? innerX + contentPad + textAreaW / 2
      : align === 'right'
        ? innerX + contentPad + textAreaW
        : innerX + contentPad;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  ctx.fillStyle = '#475569';
  ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(displayNickname, textX, headerY);

  ctx.fillStyle = '#020617';
  ctx.font = '800 40px "Bricolage Grotesque", sans-serif';
  ctx.fillText(displayName, textX, headerY + 28, textAreaW);

  // Artwork box (4:3)
  const artX = innerX + contentPad;
  const artY = headerY + 96;
  const artW = innerW - contentPad * 2;
  const artH = Math.round((artW * 3) / 4); // 495

  ctx.save();
  drawRoundedRect(ctx, artX, artY, artW, artH, 20);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.clip();

  if (imageUrl) {
    try {
      const artImg = await loadImage(imageUrl);
      const scale = Math.max(artW / artImg.width, artH / artImg.height);
      const dw = artImg.width * scale;
      const dh = artImg.height * scale;
      ctx.drawImage(artImg, artX + (artW - dw) / 2, artY + (artH - dh) / 2, dw, dh);
    } catch {
      ctx.fillStyle = el.primaryHex;
      ctx.fillRect(artX, artY, artW, artH);
    }
  } else {
    const rad = ctx.createRadialGradient(
      artX + artW / 2,
      artY + artH * 0.44,
      20,
      artX + artW / 2,
      artY + artH / 2,
      artW * 0.65
    );
    rad.addColorStop(0, avatar?.bgHex ?? el.surfaceHex);
    rad.addColorStop(0.6, el.secondaryHex);
    rad.addColorStop(1, el.primaryHex);
    ctx.fillStyle = rad;
    ctx.fillRect(artX, artY, artW, artH);

    ctx.beginPath();
    ctx.arc(artX + artW / 2, artY + artH / 2 - 14, 92, 0, Math.PI * 2);
    ctx.fillStyle = avatar?.bgHex ?? '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.font = '104px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(avatar?.emoji ?? el.emoji, artX + artW / 2, artY + artH / 2 - 10);

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    drawRoundedRect(ctx, artX + artW / 2 - 90, artY + artH / 2 + 96, 180, 38, 10);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(avatar?.name ?? el.name, artX + artW / 2, artY + artH / 2 + 115);
  }

  // Bottom-left artwork source pill
  ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
  const tagText = `${el.name} · ${sourceLabel}`;
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  const tagW = Math.min(artW - 32, ctx.measureText(tagText).width + 26);
  drawRoundedRect(ctx, artX + 14, artY + artH - 46, tagW, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, artX + 27, artY + artH - 30);
  ctx.restore();

  // Artwork border
  ctx.save();
  drawRoundedRect(ctx, artX, artY, artW, artH, 20);
  ctx.strokeStyle = el.primaryHex;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Moves & Stats
  const statsY = artY + artH + 28;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('⚔ Quick Attack', artX, statsY + 14);

  ctx.textAlign = 'right';
  ctx.font = '700 23px "JetBrains Mono", monospace';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${el.baseAtk} DMG`, artX + artW, statsY + 14);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(artX, statsY + 38);
  ctx.lineTo(artX + artW, statsY + 38);
  ctx.stroke();

  // Legendary Move Card
  const moveBoxY = statsY + 54;
  const moveBoxH = 126;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  drawRoundedRect(ctx, artX, moveBoxY, artW, moveBoxH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#020617';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${el.emoji} ${el.moveName}`, artX + 20, moveBoxY + 32);

  const dmgText = `${el.baseAtk + 18} DMG`;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  const dmgW = ctx.measureText(dmgText).width + 24;
  ctx.fillStyle = el.primaryHex;
  drawRoundedRect(ctx, artX + artW - 20 - dmgW, moveBoxY + 15, dmgW, 34, 8);
  ctx.fill();
  ctx.fillStyle = el.textOnAccentHex;
  ctx.textAlign = 'center';
  ctx.fillText(dmgText, artX + artW - 20 - dmgW / 2, moveBoxY + 32);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#475569';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  wrapText(ctx, el.moveDescription, artX + 20, moveBoxY + 62, artW - 40, 26, 2);

  // Card inner footer
  const footY = innerY + innerH - 72;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.beginPath();
  ctx.moveTo(artX, footY);
  ctx.lineTo(artX + artW, footY);
  ctx.stroke();

  const strongNames = el.strongAgainst.map((id) => getElement(id).name).join(', ');
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Strong: ${strongNames}`, artX, footY + 12);

  ctx.textAlign = 'right';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(`DEF ${el.baseDef}`, artX + artW, footY + 12);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = 'italic 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(params.design.motto || 'Digital Arts / Workshop Team / DPSG MR', artX, footY + 40, artW - 110);

  if (params.design.showSerialOnFront) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`#${visitorNumber}`, artX + artW, footY + 39);
  }
  ctx.restore();

  // Below-the-Card Attribution Strip:
  // [DPSG Logo] — "Digital Arts / Workshop Team / DPSG MR" + Visitor Card #001 — [PokéVerse Logo]
  const stripY = cardY + cardH + stripGap;
  ctx.save();
  drawRoundedRect(ctx, cardX, stripY, cardW, stripH, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  try {
    const [dpsgImg, pokeImg] = await Promise.all([
      loadImage('/assets/aistudio/DPSGMR-Logo_97c04526.png'),
      loadImage('/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png'),
    ]);
    const dpsgH = 74;
    const dpsgW = (dpsgImg.width / dpsgImg.height) * dpsgH;
    ctx.drawImage(dpsgImg, cardX + 24, stripY + (stripH - dpsgH) / 2, dpsgW, dpsgH);

    const pokeH = 62;
    const pokeW = (pokeImg.width / pokeImg.height) * pokeH;
    ctx.drawImage(pokeImg, cardX + cardW - 24 - pokeW, stripY + (stripH - pokeH) / 2, pokeW, pokeH);
  } catch {
    // Logos are optional fallback if unavailable
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 21px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Digital Arts / Workshop Team / DPSG MR', cardX + cardW / 2, stripY + stripH / 2 - 14);

  ctx.fillStyle = '#475569';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(`Visitor Card #${visitorNumber}`, cardX + cardW / 2, stripY + stripH / 2 + 18);
  ctx.restore();

  // Trigger download
  const safeName = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'visitor';
  const fileName = `DPSG-PokeVerse-Card-${visitorNumber}-${safeName}.png`;

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  return fileName;
}
