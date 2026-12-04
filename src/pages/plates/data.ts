/**
 * Placas ao vivo. Leituras de placa (LPR) chegando em tempo real das câmeras de acesso e estacionamento.
 * Mesma lógica de Faces ao vivo: leitura comum, veículo não cadastrado (em observação) e placa de watchlist.
 * Placas cadastradas vêm do cadastro de Veículos; as demais são geradas no padrão Mercosul. Tudo sintético.
 */
import { CAMS, type Cam } from '../mural/data';

export type PlateKind = 'comum' | 'observacao' | 'watchlist';
export type Shape = 'carro' | 'suv' | 'moto' | 'caminhao';
export type Dir = 'entrada' | 'saida' | null;
export type Read = {
  id: string; src: string; at: number; plate: string; kind: PlateKind;
  /** Confiança da leitura da placa (OCR) em %. */
  conf: number; track: number; dir: Dir;
  shape: Shape; color: string; colorHex: string;
  /** Marca/modelo: do cadastro, ou o que o motor reconheceu (pode vir vazio). */
  model: string; registered: boolean; owner?: string;
  /** Variação de enquadramento do recorte. */
  frame: number;
  match?: { list: string; reason: string; score: number };
};

/** Câmeras LPR: as de acesso e estacionamento (as noturnas leem em infravermelho, P&B). */
const LPR_IDS: [string, boolean][] = [
  ['estacionamento-cancela-norte', false], ['estacionamento-cancela-sul', true], ['estacionamento-setor-a', false], ['estacionamento-setor-b', false],
  ['estacionamento-setor-c', false], ['estacionamento-motos', false], ['portarias-portaria-1', false], ['portarias-portaria-2', true],
  ['portarias-guarita', true], ['portarias-doca-de-carga', false],
];
export type Source = Cam & { ir: boolean; gate: boolean };
export const SOURCES: Source[] = LPR_IDS.map(([id, ir]) => {
  const c = CAMS.find((x) => x.id === id)!;
  return { ...c, ir, gate: /cancela|portaria/.test(id) };
});
export const SRC = Object.fromEntries(SOURCES.map((s) => [s.id, s])) as Record<string, Source>;
export const STATUS_LABEL = { online: 'Online', atencao: 'Atenção', offline: 'Sem sinal' } as const;
export const KIND_LABEL: Record<PlateKind, string> = { comum: 'Leitura', observacao: 'Não cadastrado', watchlist: 'Watchlist' };
export const DIR_LABEL = { entrada: 'Entrada', saida: 'Saída' } as const;

const COLORS: [string, string][] = [['Branco', '#e9ecef'], ['Prata', '#b7bcc4'], ['Preto', '#1b1d22'], ['Cinza', '#6d727c'], ['Vermelho', '#c8303f'], ['Azul', '#2f63c8'], ['Verde', '#2f8a5a'], ['Marrom', '#6e4a30']];
const hexOf = (c: string) => (COLORS.find(([n]) => c.toLowerCase().startsWith(n.toLowerCase().slice(0, 4)))?.[1]) ?? (c === 'Laranja' ? '#d9772b' : '#9aa1ac');

type Known = { plate: string; shape: Shape; model: string; color: string; owner?: string; match?: { list: string; reason: string } };
/** Veículos do cadastro (mesmas placas da tela Veículos) que circulam pelo campus. */
const KNOWN: Known[] = [
  { plate: 'BRA2E19', shape: 'carro', model: 'Fiat Argo', color: 'Prata', owner: 'Mariana Duarte Lopes' },
  { plate: 'QWE1A23', shape: 'suv', model: 'Volkswagen Saveiro', color: 'Branco', owner: 'Frota · Manutenção' },
  { plate: 'AYK7J05', shape: 'suv', model: 'Jeep Compass', color: 'Cinza', owner: 'Carlos Eduardo Lima' },
  { plate: 'SDF6G14', shape: 'carro', model: 'Toyota Corolla', color: 'Preto', owner: 'Carla Mendes' },
  { plate: 'TUV3K77', shape: 'carro', model: 'Hyundai HB20', color: 'Branco', owner: 'Gustavo Henrique Ramos' },
  { plate: 'LMN8P02', shape: 'carro', model: 'Renault Kwid', color: 'Laranja', owner: 'Larissa Fontana' },
  { plate: 'XYZ1R39', shape: 'caminhao', model: 'Mercedes-Benz Accelo 1016', color: 'Branco', owner: 'Fornecedor · Limpa Mais' },
  { plate: 'CDE5S81', shape: 'suv', model: 'Fiat Fiorino', color: 'Branco', owner: 'Fornecedor · Redes Sul' },
  { plate: 'FGH4T26', shape: 'suv', model: 'Volkswagen T-Cross', color: 'Azul', owner: 'Rafael Souza' },
  { plate: 'JKL9U53', shape: 'carro', model: 'Honda Civic', color: 'Cinza', owner: 'André Kowalski' },
  { plate: 'RTX4C82', shape: 'moto', model: 'Honda CG 160', color: 'Preto' },
  { plate: 'TAU1F42', shape: 'suv', model: 'BYD Song Plus', color: 'Azul' },
];
/** Placas de watchlist: só aparecem se ainda não estiverem na tela. */
const WL: Known[] = [
  { plate: 'MKP3H41', shape: 'carro', model: 'Chevrolet Onix', color: 'Vermelho', match: { list: 'Furto e roubo · SINESP', reason: 'Alerta de furto (BO 2026/118.204).' } },
  { plate: 'BEE4R22', shape: 'carro', model: 'Volkswagen Gol', color: 'Prata', match: { list: 'Veículos bloqueados', reason: 'Dano ao patrimônio (OC-1184).' } },
  { plate: 'RHK2D19', shape: 'suv', model: 'Fiat Strada', color: 'Branco', match: { list: 'Acompanhamento QA Veículos', reason: 'Veículo de teste do QA.' } },
  { plate: 'QWE7J81', shape: 'moto', model: 'Honda CG 160', color: 'Preto', match: { list: 'Veículos bloqueados', reason: 'Tentativa de acesso sem credencial (OC-1203).' } },
];
const SEEN_MODELS: [Shape, string][] = [
  ['carro', 'Volkswagen Gol'], ['carro', 'Fiat Mobi'], ['carro', 'Chevrolet Onix'], ['carro', 'Hyundai HB20'], ['carro', 'Honda City'], ['carro', ''],
  ['suv', 'Jeep Renegade'], ['suv', 'Hyundai Creta'], ['suv', 'Chevrolet Tracker'], ['suv', ''], ['moto', 'Honda Biz 125'], ['moto', 'Yamaha Fazer 250'], ['moto', ''], ['caminhao', 'Volkswagen Delivery'],
];

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const randPlate = (r: () => number) => `${L[Math.floor(r() * 26)]}${L[Math.floor(r() * 26)]}${L[Math.floor(r() * 26)]}${Math.floor(r() * 10)}${L[Math.floor(r() * 26)]}${Math.floor(r() * 10)}${Math.floor(r() * 10)}`;

const live = SOURCES.filter((s) => s.status !== 'offline');
let trackN = 52000;
let idN = 0;
export const FEED_MAX = 150;

/** Gera uma leitura. Visitantes às vezes voltam (mesma placa), como na vida real. */
export function makeRead(at: number, r: () => number, shown: Read[] = []): Read {
  let s = live[Math.floor(r() * live.length)];
  const x = r();
  const free = WL.filter((w) => !shown.some((f) => f.plate === w.plate));
  const kind: PlateKind = x < 0.05 && free.length ? 'watchlist' : x < 0.4 ? 'observacao' : 'comum';
  let v: Known; let registered = true;
  if (kind === 'watchlist') v = free[Math.floor(r() * free.length)];
  else if (kind === 'comum') v = KNOWN[Math.floor(r() * KNOWN.length)];
  else {
    registered = false;
    const back = shown.filter((f) => f.kind === 'observacao');
    if (back.length && r() < 0.18) { const b = back[Math.floor(r() * back.length)]; v = { plate: b.plate, shape: b.shape, model: b.model, color: b.color }; }
    else { const [shape, model] = SEEN_MODELS[Math.floor(r() * SEEN_MODELS.length)]; v = { plate: randPlate(r), shape, model, color: COLORS[Math.floor(r() * COLORS.length)][0] }; }
  }
  if (v.shape === 'moto' && r() < 0.6) s = SRC['estacionamento-motos'];
  const night = s.ir;
  return {
    id: `r${++idN}`, src: s.id, at, plate: v.plate, kind, track: ++trackN,
    conf: Math.round((night ? 78 : 88) * 10 + r() * (night ? 180 : 115)) / 10,
    dir: s.gate ? (r() < 0.55 ? 'entrada' : 'saida') : null,
    shape: v.shape, color: v.color, colorHex: hexOf(v.color), model: v.model, registered, owner: v.owner,
    frame: Math.floor(r() * 1000),
    match: v.match ? { ...v.match, score: Math.round(94 + r() * 5.8) } : undefined,
  };
}

/** Leituras iniciais das últimas horas, com pelo menos duas placas de watchlist. */
export function initialReads(now: number): Read[] {
  const r = rng(91);
  const out: Read[] = [];
  let t = now - 30e3;
  while (out.length < 60) {
    out.push(makeRead(t, r, out));
    t -= 30e3 + r() * 200e3;
  }
  WL.slice(0, 2).forEach((w, i) => {
    if (out.some((f) => f.plate === w.plate)) return;
    const f = out[2 + i * 11];
    Object.assign(f, { kind: 'watchlist', plate: w.plate, shape: w.shape, model: w.model, color: w.color, colorHex: hexOf(w.color), registered: true, owner: undefined, match: { ...w.match!, score: 97 - i } });
  });
  return out;
}
export const rand = rng(13);
export const hms = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
