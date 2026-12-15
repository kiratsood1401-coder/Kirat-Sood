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
 * Renders the collectible trading card front with the integrated bottom-of-card
 * [DPSG Logo] — Digital Arts / Workshop Team / DPSG MR · Card #001 — [PokéVerse Logo] band
 * as a crisp high-resolution PNG and downloads it.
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
  const canvasH = pad + cardH + pad; // 1172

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
  const inset = 22;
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
  const contentPad = 32;
  const headerY = innerY + 34;
  const hpBadgeW = 148;
  const hpBadgeH = 52;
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
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(displayNickname, textX, headerY);

  ctx.fillStyle = '#020617';
  ctx.font = '800 38px "Bricolage Grotesque", sans-serif';
  ctx.fillText(displayName, textX, headerY + 26, textAreaW);

  // Artwork box (3:2)
  const artX = innerX + contentPad;
  const artY = headerY + 88;
  const artW = innerW - contentPad * 2;
  const artH = Math.round((artW * 2) / 3); // 448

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
    ctx.arc(artX + artW / 2, artY + artH / 2 - 14, 86, 0, Math.PI * 2);
    ctx.fillStyle = avatar?.bgHex ?? '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.font = '96px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(avatar?.emoji ?? el.emoji, artX + artW / 2, artY + artH / 2 - 10);

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    drawRoundedRect(ctx, artX + artW / 2 - 90, artY + artH / 2 + 88, 180, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(avatar?.name ?? el.name, artX + artW / 2, artY + artH / 2 + 106);
  }

  // Bottom-left artwork source pill
  ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
  const tagText = `${el.name} · ${sourceLabel}`;
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  const tagW = Math.min(artW - 32, ctx.measureText(tagText).width + 24);
  drawRoundedRect(ctx, artX + 14, artY + artH - 44, tagW, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, artX + 26, artY + artH - 29);
  ctx.restore();

  // Artwork border
  ctx.save();
  drawRoundedRect(ctx, artX, artY, artW, artH, 20);
  ctx.strokeStyle = el.primaryHex;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Moves & Stats
  const statsY = artY + artH + 22;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('⚔ Quick Attack', artX, statsY + 12);

  ctx.textAlign = 'right';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${el.baseAtk} DMG`, artX + artW, statsY + 12);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(artX, statsY + 34);
  ctx.lineTo(artX + artW, statsY + 34);
  ctx.stroke();

  // Legendary Move Card
  const moveBoxY = statsY + 48;
  const moveBoxH = 118;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  drawRoundedRect(ctx, artX, moveBoxY, artW, moveBoxH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#020617';
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${el.emoji} ${el.moveName}`, artX + 18, moveBoxY + 30);

  const dmgText = `${el.baseAtk + 18} DMG`;
  ctx.font = '700 19px "JetBrains Mono", monospace';
  const dmgW = ctx.measureText(dmgText).width + 24;
  ctx.fillStyle = el.primaryHex;
  drawRoundedRect(ctx, artX + artW - 18 - dmgW, moveBoxY + 13, dmgW, 34, 8);
  ctx.fill();
  ctx.fillStyle = el.textOnAccentHex;
  ctx.textAlign = 'center';
  ctx.fillText(dmgText, artX + artW - 18 - dmgW / 2, moveBoxY + 30);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  wrapText(ctx, el.moveDescription, artX + 18, moveBoxY + 58, artW - 36, 25, 2);

  // Matchup line above bottom band
  const strongNames = el.strongAgainst.map((id) => getElement(id).name).join(', ');
  const matchupY = moveBoxY + moveBoxH + 18;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Strong: ${strongNames}`, artX, matchupY);

  ctx.textAlign = 'right';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(`DEF ${el.baseDef}`, artX + artW, matchupY);

  // Integrated Bottom-of-Card Brand Strip (flush inside card frame):
  // [DPSG Logo] — "Digital Arts / Workshop Team / DPSG MR" + Card #001 — [PokéVerse Logo]
  const bandH = 92;
  const bandY = innerY + innerH - bandH;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fillRect(innerX, bandY, innerW, bandH);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, bandY);
  ctx.lineTo(innerX + innerW, bandY);
  ctx.stroke();

  try {
    const [dpsgImg, pokeImg] = await Promise.all([
      loadImage('/assets/aistudio/DPSGMR-Logo_97c04526.png'),
      loadImage('/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png'),
    ]);
    const dpsgH = 62;
    const dpsgW = (dpsgImg.width / dpsgImg.height) * dpsgH;
    ctx.drawImage(dpsgImg, innerX + 20, bandY + (bandH - dpsgH) / 2, dpsgW, dpsgH);

    const pokeH = 52;
    const pokeW = (pokeImg.width / pokeImg.height) * pokeH;
    ctx.drawImage(pokeImg, innerX + innerW - 20 - pokeW, bandY + (bandH - pokeH) / 2, pokeW, pokeH);
  } catch {
    // Logos are optional fallback if unavailable
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#020617';
  ctx.font = '700 19px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Digital Arts / Workshop Team / DPSG MR', innerX + innerW / 2, bandY + bandH / 2 - 12);

  ctx.fillStyle = '#475569';
  ctx.font = '700 17px "JetBrains Mono", monospace';
  const mottoLine =
    params.design.motto && params.design.motto !== 'Digital Arts / Workshop Team / DPSG MR'
      ? params.design.motto
      : 'UDAAN 2026';
  const bottomSub = params.design.showSerialOnFront
    ? `Card #${visitorNumber} · ${mottoLine}`
    : mottoLine;
  ctx.fillText(bottomSub, innerX + innerW / 2, bandY + bandH / 2 + 15, innerW - 240);

  ctx.restore();

  // Trigger download
  const safeName =
    displayName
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
