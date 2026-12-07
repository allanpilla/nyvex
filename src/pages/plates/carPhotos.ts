import { useEffect, useState } from 'react';
import type { Shape } from './data';

/**
 * Fotos reais de veículos (Wikimedia Commons, licenças livres) baixadas no build por scripts/fetch-cars.py
 * para public/cars/. public/cars/index.json lista as que saíram, com tipo e modelo.
 * Sem as fotos (dev local ou rede fora no build), as telas usam a ilustração.
 */
type Photo = { f: string; k: Shape; m: string };
let list: Photo[] | null = null;
let loading: Promise<Photo[]> | null = null;
const load = () => (loading ??= fetch('./cars/index.json').then((r) => (r.ok ? r.json() : [])).catch(() => []).then((l: Photo[]) => (list = Array.isArray(l) ? l : [])));

export function useCarPhotos() {
  const [l, setL] = useState<Photo[] | null>(list);
  useEffect(() => { if (!l) load().then(setL); }, [l]);
  return l;
}

/** Foto do veículo: mesmo modelo se houver, senão mesmo tipo (caminhão sem foto usa SUV). A semente mantém a mesma foto para a mesma placa. */
export function carPhoto(l: Photo[] | null, shape: Shape, seed: number, model = ''): string | null {
  if (!l?.length) return null;
  const pick = (c: Photo[]) => (c.length ? `./cars/${c[Math.abs(seed) % c.length].f}` : null);
  const mm = model.toLowerCase();
  return (mm && pick(l.filter((p) => p.k === shape && mm.startsWith(p.m.toLowerCase()))))
    || pick(l.filter((p) => p.k === shape))
    || (shape === 'caminhao' ? pick(l.filter((p) => p.k === 'suv')) : null);
}
