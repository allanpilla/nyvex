import { useEffect, useState } from 'react';
import type { Shape } from './data';

/**
 * Fotos reais de veículos (Wikimedia Commons, licenças livres) baixadas no build por scripts/fetch-cars.py
 * para public/cars/. public/cars/index.json lista as que saíram, com tipo e modelo.
 * Sem as fotos (dev local ou rede fora no build), as telas usam a ilustração.
 */
export type Photo = { f: string; k: Shape; m: string };
let list: Photo[] | null = null;
let loading: Promise<Photo[]> | null = null;
const load = () => (loading ??= fetch('./cars/index.json').then((r) => (r.ok ? r.json() : [])).catch(() => []).then((l: Photo[]) => (list = Array.isArray(l) ? l : [])));

export function useCarPhotos() {
  const [l, setL] = useState<Photo[] | null>(list);
  useEffect(() => { if (!l) load().then(setL); }, [l]);
  return l;
}

/** Foto do veículo: mesmo modelo se houver, senão mesmo tipo (caminhão sem foto usa SUV). A semente mantém a mesma foto para a mesma placa. */
export function pickPhoto(l: Photo[] | null, shape: Shape, seed: number, model = ''): Photo | null {
  if (!l?.length) return null;
  const pick = (c: Photo[]) => (c.length ? c[Math.abs(seed) % c.length] : null);
  const mm = model.toLowerCase();
  return (mm && pick(l.filter((p) => p.k === shape && mm.startsWith(p.m.toLowerCase()))))
    || pick(l.filter((p) => p.k === shape))
    || (shape === 'caminhao' ? pick(l.filter((p) => p.k === 'suv')) : null);
}
export const photoSrc = (p: Photo) => `./cars/${p.f}`;

/* ───────────── cor predominante da foto ───────────── */

export type NamedColor = { name: string; hex: string };
const PALETTE: [string, string, [number, number, number]][] = [
  ['Preto', '#1b1d22', [28, 29, 32]], ['Branco', '#eef0f3', [232, 234, 236]], ['Prata', '#b7bcc4', [178, 182, 188]], ['Cinza', '#6d727c', [108, 112, 120]],
  ['Vermelho', '#c8303f', [170, 32, 42]], ['Azul', '#2f63c8', [42, 74, 150]], ['Verde', '#2f8a5a', [44, 112, 72]], ['Marrom', '#6e4a30', [104, 72, 48]],
  ['Amarelo', '#e8b62c', [222, 182, 44]], ['Laranja', '#d9772b', [212, 112, 40]],
];
const colorCache = new Map<string, Promise<NamedColor | null>>();

/** Cor da carroceria: pixels da faixa central de baixo (capô e para-choque), pela cor nomeada mais próxima. */
export function photoColor(src: string): Promise<NamedColor | null> {
  let p = colorCache.get(src);
  if (p) return p;
  p = new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      try {
        const W = 48, H = 30, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const ctx = cv.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, img.width * 0.25, img.height * 0.45, img.width * 0.5, img.height * 0.35, 0, 0, W, H);
        const d = ctx.getImageData(0, 0, W, H).data;
        const votes = new Map<number, number>();
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
          let best = 0, bd = Infinity;
          PALETTE.forEach(([, , c], j) => {
            const chroma = j >= 4;
            if (chroma && sat < 0.3) return; // cor “forte” só com saturação de verdade
            const dist = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
            if (dist < bd) { bd = dist; best = j; }
          });
          votes.set(best, (votes.get(best) ?? 0) + (best === 0 ? 0.6 : 1)); // sombras e grade puxam para o preto: pesam menos
        }
        const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
        res(top ? { name: PALETTE[top[0]][0], hex: PALETTE[top[0]][1] } : null);
      } catch { res(null); }
    };
    img.onerror = () => res(null);
    img.src = src;
  });
  colorCache.set(src, p);
  return p;
}
