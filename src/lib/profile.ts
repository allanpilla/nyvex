import { useSyncExternalStore } from 'react';
import { storage } from './storage';

/** Dados do usuário logado (protótipo): usados no menu lateral, no menu do usuário e na tela Meu perfil. */
export type Profile = {
  name: string;
  email: string;
  phone: string;
  title: string;
  unit: string;
  team: string;
  role: string;
  /** Foto reduzida (data URL) ou vazio para mostrar as iniciais. */
  photo: string;
  twoFactor: boolean;
  notifyAlerts: boolean;
  notifyAssigned: boolean;
  soundCritical: boolean;
  dailyDigest: boolean;
};

export const PROFILE_DEFAULTS: Profile = {
  name: 'Ana Ferreira',
  email: 'ana.ferreira@unibrasil.edu.br',
  phone: '(41) 99812-4410',
  title: 'Coordenadora de segurança',
  unit: 'Central de monitoramento · Campus Tarumã',
  team: 'Operacional',
  role: 'admin',
  photo: '',
  twoFactor: true,
  notifyAlerts: true,
  notifyAssigned: true,
  soundCritical: true,
  dailyDigest: false,
};

const KEY = 'nx-profile';
const read = (): Profile => {
  try { return { ...PROFILE_DEFAULTS, ...JSON.parse(storage.get(KEY) ?? '{}') }; } catch { return PROFILE_DEFAULTS; }
};
let current = read();
const subs = new Set<() => void>();

export function saveProfile(p: Partial<Profile>) {
  current = { ...current, ...p };
  storage.set(KEY, JSON.stringify(current));
  subs.forEach((f) => f());
}

export function useProfile(): Profile {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => current);
}

export const profileInitials = (n: string) => n.trim().split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase() || '?';

export const ROLE_LABEL: Record<string, string> = { super_admin: 'Super Admin', admin: 'Administrador', operator: 'Operador', viewer: 'Visualizador', member: 'Membro' };
