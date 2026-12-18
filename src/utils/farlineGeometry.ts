import * as THREE from 'three';
import type { Question } from '../types/awards';

export const BOARD_W = 5.6;
export const BOARD_H = 4.05;
export const BOARD_D = 0.095;
export const BOARD_YAW = -0.74; // ~ -42.4 deg: faces user more while keeping 3D birch edge
export const CLIP_ANCHOR_X = 0.08; // clip sits 8% in from left edge
export const FOCUS_T = 2.35; // active board sits clearly visible above bottom dock
export const DEFAULT_WIRE_SAG = 0.66;
export const WIRE_BASE_STEP = 1.48;
export const WIRE_FRONT_EXTRA_GAP = 0.95;

export const CARD_PALETTES: [string, string, string][] = [
  ['#0F243E', '#21486D', '#D9993C'],
  ['#3B1D15', '#7B3D29', '#E2B272'],
  ['#163835', '#36726C', '#EBC980'],
  ['#2B1C2D', '#673857', '#DF836E'],
  ['#0E1C2D', '#3D5775', '#B9C4C9'],
  ['#311930', '#644870', '#8FB5C2'],
];

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function padTwo(n: number): string {
  return String(n).padStart(2, '0');
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function createBoardTexture(
  q: Question,
  festiveImg?: HTMLImageElement | null
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 740;
  const ctx = canvas.getContext('2d')!;

  const palette = CARD_PALETTES[(q.index - 1) % CARD_PALETTES.length];
  if (festiveImg && q.index % 5 === 0) {
    const imgRatio = festiveImg.width / Math.max(1, festiveImg.height);
    const cvsRatio = canvas.width / canvas.height;
    let dw = canvas.width;
    let dh = canvas.height;
    let dx = 0;
    let dy = 0;
    if (imgRatio > cvsRatio) {
      dw = canvas.height * imgRatio;
      dx = (canvas.width - dw) / 2;
    } else {
      dh = canvas.width / imgRatio;
      dy = (canvas.height - dh) / 2;
    }
    ctx.drawImage(festiveImg, dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(12, 12, 14, 0.28)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, palette[0]);
    grad.addColorStop(0.55, palette[1]);
    grad.addColorStop(1, palette[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Atmospheric vignette for legibility & print depth
  const vig = ctx.createLinearGradient(0, 0, 0, canvas.height);
  vig.addColorStop(0, 'rgba(0,0,0,0.28)');
  vig.addColorStop(0.42, 'rgba(0,0,0,0.06)');
  vig.addColorStop(1, 'rgba(0,0,0,0.74)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top metadata row (shifted slightly right of the top-left clip)
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '500 22px "Geist Mono", "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`AWARD ${padTwo(q.index)}`, 132, 68);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(`${q.totalVotes} VOTES`, canvas.width - 54, 68);

  // Center emblem (placed in upper-middle half so monumental foreground boards stay legible)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.font = '168px sans-serif';
  ctx.fillText(q.emoji, canvas.width / 2, canvas.height * 0.31);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Award title positioned in middle band so lower-left foreground crop never hides it
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 74px "Anton", Impact, sans-serif';
  const titleLines = wrapText(
    ctx,
    q.shortTitle.toUpperCase(),
    canvas.width - 120
  ).slice(0, 2);
  const baseLineY =
    titleLines.length > 1 ? canvas.height * 0.56 : canvas.height * 0.6;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, 56, baseLineY + i * 74);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '400 25px "Geist", Inter, sans-serif';
  const sub =
    q.title.length > 52 ? `${q.title.slice(0, 50).trim()}…` : q.title;
  ctx.fillText(sub, 56, baseLineY + titleLines.length * 74 - 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function getWirePoint(
  t: number,
  sagAmp = DEFAULT_WIRE_SAG,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const norm = clamp((t + 1.8) / 13.0, 0, 1);
  const sag = -sagAmp * 4 * norm * (1 - norm);
  return target.set(-3.7 + t * 1.54, -0.36 + t * 0.78 + sag, 4.35 - t * 1.32);
}

/**
 * Maps continuous relative index `u = boardIdx - activeScrollIndex`
 * to a wire coordinate `t`, keeping the gap behind `u = 0` uniform
 * (`WIRE_BASE_STEP`) while widening only the front gap (`u < 0`).
 */
export function wireTFromRel(u: number): number {
  const frontShift =
    u < 0
      ? -WIRE_FRONT_EXTRA_GAP * Math.pow(Math.tanh(-u * 1.35), 2)
      : 0;
  return FOCUS_T + u * WIRE_BASE_STEP + frontShift;
}

export function getFarlineCameraPose(
  aspect: number,
  baseFov = 32,
  pan = 0,
  elevation = 0
) {
  const isPortrait = aspect < 0.9;
  const camX = (isPortrait ? 0.45 : -0.6) + pan * 0.032;
  const camY = (isPortrait ? 2.1 : 2.7) + elevation * 0.025;
  const camZ = isPortrait ? 18.2 : 14.5;
  const lookX = (isPortrait ? 0.65 : 0.3) + pan * 0.015;
  const lookY = (isPortrait ? -0.15 : 0.25) + elevation * 0.01;
  const fov = isPortrait ? Math.max(baseFov, 38) : baseFov;
  return { camX, camY, camZ, lookX, lookY, fov };
}
