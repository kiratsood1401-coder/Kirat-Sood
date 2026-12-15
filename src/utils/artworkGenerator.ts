import type {
  ArtStylePreset,
  ElementId,
  OperatorSettings,
  PokemonAvatarId,
} from '../types/pokeverse';
import { getElement } from '../data/elements';
import { getPokemonAvatar } from '../data/avatars';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to read image data on this device.'));
    img.src = src;
  });
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Fast separable box blur on flat Float32Array buffers (stride = 1 or 4).
 */
function boxBlur(
  src: Float32Array,
  w: number,
  h: number,
  radius: number,
  stride: number,
  channels: number
): Float32Array {
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);
  const inv = 1 / (2 * radius + 1);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const rowOff = y * w * stride;
    for (let c = 0; c < channels; c++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = clamp(k, 0, w - 1);
        sum += src[rowOff + sx * stride + c];
      }
      for (let x = 0; x < w; x++) {
        tmp[rowOff + x * stride + c] = sum * inv;
        const addX = clamp(x + radius + 1, 0, w - 1);
        const remX = clamp(x - radius, 0, w - 1);
        sum += src[rowOff + addX * stride + c] - src[rowOff + remX * stride + c];
      }
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < channels; c++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = clamp(k, 0, h - 1);
        sum += tmp[(sy * w + x) * stride + c];
      }
      for (let y = 0; y < h; y++) {
        dst[(y * w + x) * stride + c] = sum * inv;
        const addY = clamp(y + radius + 1, 0, h - 1);
        const remY = clamp(y - radius, 0, h - 1);
        sum += tmp[(addY * w + x) * stride + c] - tmp[(remY * w + x) * stride + c];
      }
    }
  }

  return dst;
}

/**
 * Applies an authentic anime/Pokémon cel-shaded portrait pass on-device:
 * auto-levels -> edge-preserving smoothing -> smooth multi-tone cel quantization -> crisp anime ink contours.
 */
function applyAnimeCelShader(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primaryHex: string,
  secondaryHex: string,
  intensity: OperatorSettings['auraIntensity']
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const d = imageData.data;
  const n = width * height;
  const cur = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) cur[i] = d[i];

  // Auto-levels contrast normalization for bright studio portraits
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const luma = (0.299 * cur[i * 4] + 0.587 * cur[i * 4 + 1] + 0.114 * cur[i * 4 + 2]) | 0;
    hist[clamp(luma, 0, 255)]++;
  }
  let lo = 0;
  let hi = 255;
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc > n * 0.01) {
      lo = i;
      break;
    }
  }
  acc = 0;
  for (let i = 255; i >= 0; i--) {
    acc += hist[i];
    if (acc > n * 0.01) {
      hi = i;
      break;
    }
  }
  const gain = Math.min(1.65, 255 / Math.max(42, hi - lo));
  lo = Math.min(lo, 58);
  for (let i = 0; i < n * 4; i += 4) {
    cur[i] = clamp((cur[i] - lo) * gain, 0, 255);
    cur[i + 1] = clamp((cur[i + 1] - lo) * gain, 0, 255);
    cur[i + 2] = clamp((cur[i + 2] - lo) * gain, 0, 255);
  }

  // Two-pass edge-preserving smoothing so skin/clothes turn into clean anime flats while eyes/features remain crisp
  const passes: [number, number, number][] = [
    [6, 14, 44],
    [3, 10, 32],
  ];
  for (const [radius, t0, t1] of passes) {
    const blurred = boxBlur(boxBlur(cur, width, height, radius, 4, 3), width, height, radius, 4, 3);
    for (let i = 0; i < n * 4; i += 4) {
      const dr = Math.abs(cur[i] - blurred[i]);
      const dg = Math.abs(cur[i + 1] - blurred[i + 1]);
      const db = Math.abs(cur[i + 2] - blurred[i + 2]);
      const t = smoothstep(t0, t1, Math.max(dr, dg, db));
      cur[i] = blurred[i] + (cur[i] - blurred[i]) * t;
      cur[i + 1] = blurred[i + 1] + (cur[i + 1] - blurred[i + 1]) * t;
      cur[i + 2] = blurred[i + 2] + (cur[i + 2] - blurred[i + 2]) * t;
    }
  }

  // Difference-of-blurs anime ink lines
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    lum[i] = 0.299 * cur[i * 4] + 0.587 * cur[i * 4 + 1] + 0.114 * cur[i * 4 + 2];
  }
  const g1 = boxBlur(lum, width, height, 1, 1, 1);
  const g2 = boxBlur(boxBlur(lum, width, height, 3, 1, 1), width, height, 3, 1, 1);

  const ink = hexToRgb(primaryHex);
  const glow = hexToRgb(secondaryHex);
  const levels = 5;
  const sat = intensity === 'vibrant' ? 1.42 : intensity === 'subtle' ? 1.24 : 1.34;
  const toneK = intensity === 'vibrant' ? 0.34 : intensity === 'subtle' ? 0.18 : 0.26;

  for (let i = 0; i < n; i++) {
    const j = i * 4;
    let r = cur[j];
    let g = cur[j + 1];
    let b = cur[j + 2];
    const L = Math.max(1, lum[i]);
    const q = (L / 255) * levels;
    const f = Math.floor(q);
    const s = smoothstep(0.35, 0.65, q - f);
    let Lq = ((f + s) / levels) * 255;
    Lq = L * 0.26 + Lq * 0.74;

    const k = Lq / L;
    r *= k;
    g *= k;
    b *= k;

    // Vibrant anime color saturation boost
    r = Lq + (r - Lq) * sat;
    g = Lq + (g - Lq) * sat;
    b = Lq + (b - Lq) * sat;

    // Elemental shadow & highlight tint
    const normL = clamp(Lq / 255, 0, 1);
    const sh = (1 - normL) * (1 - normL) * toneK * 0.65;
    const hl = normL * normL * normL * 0.16;
    r += (ink[0] * 0.45 - r) * sh + (glow[0] - r) * hl;
    g += (ink[1] * 0.45 - g) * sh + (glow[1] - g) * hl;
    b += (ink[2] * 0.45 - b) * sh + (glow[2] - b) * hl;

    // Crisp dark anime ink outlines
    const edge = smoothstep(2.3, 7.6, g2[i] - g1[i]) * 0.88;
    const inkR = 18 + ink[0] * 0.18;
    const inkG = 22 + ink[1] * 0.18;
    const inkB = 38 + ink[2] * 0.18;
    d[j] = clamp(r + (inkR - r) * edge, 0, 255);
    d[j + 1] = clamp(g + (inkG - g) * edge, 0, 255);
    d[j + 2] = clamp(b + (inkB - b) * edge, 0, 255);
    d[j + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Resizes an uploaded image locally so it fits safely in browser storage while staying crisp for printing.
 */
export async function downscaleUploadedImage(
  file: File,
  maxDimension: number = 900
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Crops a photo locally on-device using zoom & normalized pan offsets (-1..1).
 */
export async function cropPhotoOnDevice(
  sourceDataUrl: string,
  zoom: number,
  panX: number,
  panY: number,
  outputWidth = 560,
  outputHeight = 420
): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = outputHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, outputWidth, outputHeight);

  const coverScale = Math.max(outputWidth / img.width, outputHeight / img.height);
  const drawW = img.width * coverScale * zoom;
  const drawH = img.height * coverScale * zoom;

  const maxOffsetX = Math.max(0, (drawW - outputWidth) / 2);
  const maxOffsetY = Math.max(0, (drawH - outputHeight) / 2);

  const drawX = (outputWidth - drawW) / 2 + panX * maxOffsetX;
  const drawY = (outputHeight - drawH) / 2 + panY * maxOffsetY;

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Generates stylized anime Pokémon-inspired or elemental character artwork 100% locally on-device.
 * Preserves the original photo completely untouched.
 */
export async function generateLocalCharacterArtwork(params: {
  sourcePhotoDataUrl: string | null;
  pokemonAvatarId: PokemonAvatarId | null;
  elementId: ElementId;
  stylePreset: ArtStylePreset;
  settings: OperatorSettings;
  characterName?: string;
}): Promise<string> {
  const { sourcePhotoDataUrl, pokemonAvatarId, elementId, stylePreset, settings } = params;
  const el = getElement(elementId);
  const width = 560;
  const height = 420;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  // 1. Element backdrop gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, el.surfaceHex);
  bgGrad.addColorStop(0.55, el.secondaryHex + '55');
  bgGrad.addColorStop(1, el.primaryHex + 'cc');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric radial energy rays (keeps center subject clean)
  ctx.save();
  ctx.translate(width / 2, height / 2);
  const rayCount = 14;
  for (let i = 0; i < rayCount; i++) {
    ctx.rotate((Math.PI * 2) / rayCount);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-20, -height);
    ctx.lineTo(20, -height);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.06)';
    ctx.fill();
  }
  ctx.restore();

  // 2. Render subject (either cropped photo or Pokémon avatar emblem)
  if (sourcePhotoDataUrl) {
    const img = await loadImage(sourcePhotoDataUrl);

    if (stylePreset === 'pixel-pop') {
      const pixelCanvas = document.createElement('canvas');
      pixelCanvas.width = 72;
      pixelCanvas.height = 54;
      const pCtx = pixelCanvas.getContext('2d');
      if (pCtx) {
        pCtx.drawImage(img, 0, 0, 72, 54);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(pixelCanvas, 0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
      }
    } else if (stylePreset === 'anime-pokemon' || stylePreset === 'cel-shaded') {
      const coverScale = Math.max(width / img.width, height / img.height);
      const dw = img.width * coverScale;
      const dh = img.height * coverScale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);

      // True anime cel-shading + crisp ink outlines
      applyAnimeCelShader(
        ctx,
        width,
        height,
        el.primaryHex,
        el.secondaryHex,
        stylePreset === 'anime-pokemon' ? 'vibrant' : settings.auraIntensity
      );
    } else {
      ctx.save();
      ctx.filter =
        stylePreset === 'comic-ink'
          ? 'contrast(1.32) saturate(1.12)'
          : 'contrast(1.10) saturate(1.22)';
      const coverScale = Math.max(width / img.width, height / img.height);
      const dw = img.width * coverScale;
      const dh = img.height * coverScale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Gentle elemental color grading along edges only (keeps face clear and natural)
    const auraAlpha =
      settings.auraIntensity === 'subtle'
        ? 0.24
        : settings.auraIntensity === 'vibrant'
          ? 0.5
          : 0.36;
    const vignette = ctx.createRadialGradient(
      width / 2,
      height * 0.44,
      width * 0.22,
      width / 2,
      height / 2,
      width * 0.72
    );
    vignette.addColorStop(0, 'rgba(255,255,255,0)');
    vignette.addColorStop(0.65, hexToRgba(el.secondaryHex, auraAlpha * 0.45));
    vignette.addColorStop(1, hexToRgba(el.primaryHex, auraAlpha));
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    // Anime energy ring & corner sparkle stars around perimeter (keeps center face unobstructed)
    if (stylePreset === 'anime-pokemon') {
      drawAnimeEnergyEffects(ctx, width, height, el.primaryHex, el.secondaryHex);
    }

    if (stylePreset === 'comic-ink') {
      ctx.fillStyle = hexToRgba('#0F172A', 0.14);
      for (let x = 14; x < width; x += 18) {
        for (let y = 14; y < height; y += 18) {
          const distFromCenter = Math.hypot(x - width / 2, y - height * 0.45);
          if (distFromCenter > 175) {
            ctx.beginPath();
            ctx.arc(x, y, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  } else {
    // Pokémon Avatar stylized emblem art
    const avatar = getPokemonAvatar(pokemonAvatarId) ?? getPokemonAvatar('pikachu')!;
    const cx = width / 2;
    const cy = height / 2 - 6;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 132, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(el.primaryHex, 0.24);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = el.primaryHex;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fillStyle = avatar.bgHex;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.font = '102px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(avatar.emoji, cx, cy + 4);
    ctx.restore();

    if (stylePreset === 'anime-pokemon') {
      drawAnimeEnergyEffects(ctx, width, height, el.primaryHex, el.secondaryHex);
    }
  }

  // 3. Elemental frame rim (crisp inner border)
  ctx.save();
  ctx.strokeStyle = el.primaryHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, width - 10, height - 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, width - 26, height - 26);
  ctx.restore();

  // 4. Optional subtle UDAAN 2026 badge in bottom-right corner
  if (settings.includeWorkshopStamp) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(width - 170, height - 38, 152, 22);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      stylePreset === 'anime-pokemon'
        ? `ANIME · ${el.name.toUpperCase()}`
        : `${el.name.toUpperCase()} · UDAAN 26`;
    ctx.fillText(label, width - 94, height - 27);
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.92);
}

function drawAnimeEnergyEffects(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primaryHex: string,
  secondaryHex: string
): void {
  ctx.save();
  // Soft luminous energy aura ring framing the portrait
  ctx.strokeStyle = hexToRgba(secondaryHex, 0.55);
  ctx.lineWidth = 3;
  ctx.shadowColor = primaryHex;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.48, width * 0.36, height * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp 4-point anime sparkles strictly along outer corners/edges
  const sparkles: [number, number, number][] = [
    [42, 48, 10],
    [width - 48, 54, 12],
    [54, height - 54, 9],
    [width - 54, height - 68, 10],
    [82, 108, 6],
    [width - 80, 118, 7],
  ];
  for (const [sx, sy, sr] of sparkles) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.quadraticCurveTo(sx, sy, sx + sr, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + sr);
    ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
    ctx.fill();
  }
  ctx.restore();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
