import { useEffect, useState } from 'react';
import { Icon } from '../../ds/components';
import { BRAND_PATHS } from './brands';
import { photoColor, photoSrc, pickPhoto, useCarPhotos, type NamedColor } from './carPhotos';
import type { Shape } from './data';

/** Marca = primeira palavra (Mercedes-Benz, Volkswagen…); modelo = o resto. */
export const splitModel = (m: string) => { const [b, ...r] = m.trim().split(/\s+/); return { brand: b ?? '', model: r.join(' ') }; };
const PICKUPS = /strada|saveiro|hilux|toro|s10|ranger|montana/i;
export const shapeLabel = (shape: Shape, model: string) =>
  shape === 'moto' ? 'Motocicleta' : shape === 'caminhao' ? 'Caminhão' : shape === 'suv' ? (PICKUPS.test(model) ? 'Caminhonete' : 'SUV') : 'Automóvel';

export type Look = { src: string | null; brand: string; model: string; type: string; color: NamedColor | null; onError: () => void };

/**
 * Como o veículo aparece: foto real (quando houver) e marca, modelo e cor que batem com a foto.
 * Sem foto, usa o que veio dos dados.
 */
export function useVehicleLook(v: { plate: string; shape: Shape; model?: string; color?: NamedColor | null }, seed: number): Look {
  const photos = useCarPhotos();
  const [bad, setBad] = useState(false);
  const ph = bad ? null : pickPhoto(photos, v.shape, seed, v.model);
  const src = ph ? photoSrc(ph) : null;
  const [color, setColor] = useState<NamedColor | null>(src ? null : v.color ?? null);
  useEffect(() => {
    if (!src) { setColor(v.color ?? null); return; }
    let live = true;
    photoColor(src).then((c) => live && setColor(c ?? v.color ?? null));
    return () => { live = false; };
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const full = ph ? ph.m : v.model ?? '';
  const { brand, model } = splitModel(full);
  return { src, brand, model, type: shapeLabel(ph?.k ?? v.shape, full), color, onError: () => setBad(true) };
}

/** Logo da marca (ou a inicial, sem logo). */
export function BrandMark({ brand, size = 18 }: { brand: string; size?: number }) {
  const d = BRAND_PATHS[brand];
  return (
    <span className="pl-brand" style={{ width: size, height: size }} aria-hidden="true">
      {d ? <svg viewBox="0 0 24 24" width={size * 0.72} height={size * 0.72}><path d={d} fill="currentColor" /></svg> : <b>{brand.slice(0, 1)}</b>}
    </span>
  );
}

/** Linha “logo Marca Modelo”. */
export function BrandLine({ look }: { look: Look }) {
  if (!look.brand) return <span className="pl-vline pl-muted"><Icon name="car" size={16} />Modelo não reconhecido</span>;
  return <span className="pl-vline is-brand"><BrandMark brand={look.brand} /><span><b>{look.brand}</b> {look.model}</span></span>;
}

/** Linha “ícone Tipo · ● Cor”. */
export function TypeLine({ look }: { look: Look }) {
  return (
    <span className="pl-vline">
      <span className="pl-vline__i"><Icon name="car" size={14} />{look.type}</span>
      {look.color && <span className="pl-vline__i"><i className="pl-dot" style={{ background: look.color.hex }} />{look.color.name}</span>}
    </span>
  );
}
