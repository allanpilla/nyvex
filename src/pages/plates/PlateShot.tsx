import { useState } from 'react';
import type { Read, Shape } from './data';
import { photoSrc, pickPhoto, useCarPhotos } from './carPhotos';

/** Placa no padrão Mercosul: faixa azul com “BRASIL”, caracteres pretos. */
export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`pl-plate is-${size}`} aria-label={`Placa ${plate}`}>
      <span className="pl-plate__band"><i />BRASIL<b /></span>
      <span className="pl-plate__n">{plate}</span>
    </span>
  );
}

/** Semente estável por placa: o mesmo veículo aparece sempre com a mesma foto. */
export const plateSeed = (p: string) => [...p].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/**
 * Recorte da câmera LPR: foto real do veículo de frente (P&B nas câmeras infravermelhas).
 * Sem foto disponível, usa a ilustração.
 */
export function PlateShot({ r, night }: { r: Pick<Read, 'plate' | 'shape' | 'frame' | 'colorHex'> & { model?: string }; night: boolean }) {
  const c = useCarPhotos();
  const [bad, setBad] = useState(false);
  const ph = bad ? null : pickPhoto(c, r.shape, plateSeed(r.plate), r.model);
  const src = ph ? photoSrc(ph) : null;
  if (src) return <CarPhoto src={src} night={night} frame={r.frame} onError={() => setBad(true)} />;
  return <PlateArt r={r} night={night} />;
}

export function CarPhoto({ src, night, frame = 0, onError }: { src: string; night: boolean; frame?: number; onError?: () => void }) {
  // Enquadramento varia um pouco por leitura, como câmeras em posições diferentes.
  const pos = `${45 + (frame % 5) * 2.5}% ${50 + ((frame >> 3) % 4) * 4}%`;
  return <img className={`pl-shot pl-photo${night ? ' is-night' : ''}`} src={src} alt="" loading="lazy" draggable={false} style={{ objectPosition: pos }} onError={onError} />;
}

export type ShotInput = { plate: string; shape: Shape; frame: number; colorHex: string };

/**
 * Ilustração do recorte: veículo de frente com a placa na grade.
 * O enquadramento varia um pouco por leitura; câmeras infravermelhas ficam em P&B.
 */
function PlateArt({ r, night }: { r: ShotInput; night: boolean }) {
  const dx = ((r.frame % 7) - 3) * 4;
  const sc = 0.74 + ((r.frame >> 3) % 5) * 0.03;
  const body = r.colorHex;
  const dark = /^#(1|2|3|4|5|6)/.test(body);
  const hi = dark ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.35)';
  const plateEl = (x: number, y: number, w: number) => {
    const h = w * 0.33;
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx={2} fill="#f4f5f2" stroke="#0b0d10" strokeWidth=".8" />
        <rect x={x} y={y} width={w} height={h * 0.26} rx={1.5} fill="#1e3f9a" />
        <text x={x + w / 2} y={y + h * 0.88} textAnchor="middle" fontFamily="ui-monospace, Menlo, monospace" fontWeight="700" fontSize={h * 0.6} fill="#111" letterSpacing=".5">{r.plate}</text>
      </g>
    );
  };
  let veh: JSX.Element;
  switch (r.shape) {
    case 'moto': veh = (
      <g>
        <ellipse cx="100" cy="142" rx="26" ry="5" fill="#000" opacity=".45" />
        <rect x="93" y="104" width="14" height="40" rx="6" fill="#121418" />
        <path d="M58 52 L86 60 M142 52 L114 60" stroke="#2a2e35" strokeWidth="4" strokeLinecap="round" />
        <path d="M80 56 Q100 40 120 56 L116 96 Q100 104 84 96 Z" fill={body} />
        <path d="M84 56 Q100 46 116 56 L113 66 Q100 62 87 66 Z" fill="#0f141c" opacity=".85" />
        <circle cx="100" cy="76" r="6" fill="#fff8d8" opacity={night ? 1 : 0.85} />
        <circle cx="100" cy="76" r="10" fill="#fff8d8" opacity=".15" />
        <path d="M86 90 H114 L112 98 H88 Z" fill="#1a1d22" />
        {plateEl(84, 98, 32)}
      </g>
    ); break;
    case 'caminhao': veh = (
      <g>
        <ellipse cx="100" cy="146" rx="80" ry="6" fill="#000" opacity=".45" />
        <rect x="26" y="14" width="148" height="122" rx="8" fill={body} />
        <rect x="34" y="22" width="132" height="50" rx="4" fill="#0f141c" />
        <path d="M34 22 L80 22 L50 72 L34 72 Z" fill={hi} opacity=".5" />
        <rect x="52" y="82" width="96" height="26" rx="3" fill="#20242b" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="56" y={85 + i * 6} width="88" height="2.5" rx="1" fill="#3a3f48" />)}
        <rect x="32" y="84" width="16" height="10" rx="2" fill="#fff8d8" />
        <rect x="152" y="84" width="16" height="10" rx="2" fill="#fff8d8" />
        <rect x="26" y="116" width="148" height="20" rx="4" fill="#2a2e35" />
        {plateEl(80, 117, 40)}
      </g>
    ); break;
    default: {
      const suv = r.shape === 'suv';
      const top = suv ? 30 : 42;
      veh = (
        <g>
          <ellipse cx="100" cy="144" rx="86" ry="6" fill="#000" opacity=".45" />
          <rect x="22" y="118" width="18" height="24" rx="4" fill="#121418" />
          <rect x="160" y="118" width="18" height="24" rx="4" fill="#121418" />
          <path d={`M44 ${top + 38} L56 ${top} Q58 ${top - 4} 64 ${top - 4} H136 Q142 ${top - 4} 144 ${top} L156 ${top + 38} Z`} fill={body} />
          <path d={`M50 ${top + 36} L60 ${top + 4} H140 L150 ${top + 36} Z`} fill="#0f141c" />
          <path d={`M60 ${top + 4} H92 L70 ${top + 36} H50 Z`} fill={hi} opacity=".45" />
          <path d={`M18 ${top + 46} Q20 ${top + 36} 40 ${top + 36} H160 Q180 ${top + 36} 182 ${top + 46} V130 Q182 136 176 136 H24 Q18 136 18 130 Z`} fill={body} />
          <path d={`M18 ${top + 46} Q20 ${top + 36} 40 ${top + 36} H160 Q180 ${top + 36} 182 ${top + 46}`} fill="none" stroke={hi} strokeWidth="2" />
          <path d={`M26 ${top + 48} L56 ${top + 50} L54 ${top + 60} L28 ${top + 58} Z`} fill="#fff8d8" opacity={night ? 1 : 0.9} />
          <path d={`M174 ${top + 48} L144 ${top + 50} L146 ${top + 60} L172 ${top + 58} Z`} fill="#fff8d8" opacity={night ? 1 : 0.9} />
          <rect x="66" y={top + 50} width="68" height="14" rx="4" fill="#1a1d22" />
          <rect x="70" y={top + 54} width="60" height="2" rx="1" fill="#363b44" />
          <rect x="70" y={top + 58} width="60" height="2" rx="1" fill="#363b44" />
          <rect x="18" y="124" width="164" height="12" rx="4" fill="#1d2025" opacity=".85" />
          {plateEl(78, top + 68 > 112 ? 112 : top + 68, 44)}
        </g>
      );
    }
  }
  return (
    <svg className={`pl-shot${night ? ' is-night' : ''}`} viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="pl-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#1a1d22' : '#4a5058'} />
          <stop offset=".45" stopColor={night ? '#121418' : '#3b4047'} />
          <stop offset="1" stopColor={night ? '#0b0c0f' : '#2a2e33'} />
        </linearGradient>
      </defs>
      <rect width="200" height="150" fill="url(#pl-ground)" />
      <path d="M100 0 V150" stroke="#e8d27a" strokeOpacity=".25" strokeWidth="2" strokeDasharray="10 10" />
      <g transform={`translate(${100 + dx} 62) scale(${sc}) translate(-100 -75)`}>{veh}</g>
    </svg>
  );
}
