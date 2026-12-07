import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, ConfirmDialog, Icon, PageHeader, Sheet, Switch } from '../../ds/components';
import type { IconName } from '../../ds/icons/icons';
import type { Screen } from '../../navigation';
import { useUi } from '../../lib/useUi';
import { storage } from '../../lib/storage';
import { profileInitials, saveProfile, useProfile, type Profile } from '../../lib/profile';
import { CATALOG, ROLES, TOTAL } from '../users/data';
import { roleTone, Strength } from '../users/parts';
import '../devices/devices.css';
import '../locations/locations.css';
import '../users/users.css';
import '../settings/settings.css';
import './profile.css';

type SectionId = 'dados' | 'seguranca' | 'sessoes' | 'notificacoes' | 'acesso';
type Editable = Pick<Profile, 'name' | 'phone' | 'title' | 'photo' | 'notifyAlerts' | 'notifyAssigned' | 'soundCritical' | 'dailyDigest'>;
type Section = { id: SectionId; label: string; icon: IconName; description: string; fields: (keyof Editable)[] };

const SECTIONS: Section[] = [
  { id: 'dados', label: 'Dados pessoais', icon: 'idcard', description: 'Como você aparece para a equipe no sistema.', fields: ['name', 'phone', 'title', 'photo'] },
  { id: 'seguranca', label: 'Senha e segurança', icon: 'lock', description: 'Senha de acesso e verificação em duas etapas.', fields: [] },
  { id: 'sessoes', label: 'Sessões ativas', icon: 'door', description: 'Navegadores e aparelhos conectados à sua conta agora.', fields: [] },
  { id: 'notificacoes', label: 'Notificações', icon: 'alert', description: 'Avisos que chegam só para você, dentro do sistema e por e-mail.', fields: ['notifyAlerts', 'notifyAssigned', 'soundCritical', 'dailyDigest'] },
  { id: 'acesso', label: 'Papel e permissões', icon: 'shield', description: 'O que você pode fazer no sistema. Só um administrador altera.', fields: [] },
];

type Session = { id: string; device: string; icon: IconName; where: string; when: string; current?: boolean };
const SESSIONS: Session[] = [
  { id: 's1', device: 'Chrome · Windows', icon: 'tv', where: 'Curitiba, PR · 189.40.12.7', when: 'Agora', current: true },
  { id: 's2', device: 'Mural de vídeo · Edge · Windows', icon: 'tv', where: 'Central de monitoramento · 10.0.4.21', when: 'Ativa há 3 h' },
  { id: 's3', device: 'Safari · iPhone', icon: 'signal', where: 'Curitiba, PR · rede móvel', when: 'Ontem, 22:14' },
];

const KEY_SEC = 'nx-profile-section';
const pick = (p: Profile): Editable => ({ name: p.name, phone: p.phone, title: p.title, photo: p.photo, notifyAlerts: p.notifyAlerts, notifyAssigned: p.notifyAssigned, soundCritical: p.soundCritical, dailyDigest: p.dailyDigest });
const phoneOk = (v: string) => !v.trim() || v.replace(/\D/g, '').length >= 10;

/** Reduz a foto escolhida para 160×160 (recorte central), para guardar no navegador. */
function shrink(file: File): Promise<string> {
  return new Promise((ok, fail) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = 160, c = document.createElement('canvas');
      c.width = s; c.height = s;
      const m = Math.min(img.width, img.height);
      c.getContext('2d')!.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('imagem inválida')); };
    img.src = url;
  });
}

/** Uma linha: rótulo e explicação à esquerda, controle à direita (mesmo padrão de Configurações). */
function Row({ label, hint, children, id }: { label: ReactNode; hint?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <div className="st-row">
      <div className="st-row__txt">
        <span className="st-row__l" id={id}>{label}</span>
        {hint && <span className="st-row__h">{hint}</span>}
      </div>
      <div className="st-row__ctl">{children}</div>
    </div>
  );
}

export function ProfilePage({ screen }: { screen: Screen }) {
  const { toast } = useUi();
  const nav = useNavigate();
  const me = useProfile();
  const saved = pick(me);
  const [draft, setDraft] = useState<Editable>(saved);
  const [touched, setTouched] = useState(false);
  const [sec, setSec] = useState<SectionId>(() => {
    const s = storage.get(KEY_SEC) as SectionId | null;
    return SECTIONS.some((x) => x.id === s) ? s! : 'dados';
  });
  const [pwOpen, setPwOpen] = useState(false);
  const [pwChangedAt, setPwChangedAt] = useState('há 42 dias');
  const [confirm2fa, setConfirm2fa] = useState(false);
  const [sessions, setSessions] = useState(SESSIONS);
  const [endAll, setEndAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const dirtyKeys = useMemo(() => (Object.keys(draft) as (keyof Editable)[]).filter((k) => draft[k] !== saved[k]), [draft, saved]);
  const dirtySecs = SECTIONS.filter((s) => s.fields.some((f) => dirtyKeys.includes(f)));
  const cur = SECTIONS.find((s) => s.id === sec)!;
  const nameErr = touched && !draft.name.trim();
  const phoneErr = touched && !phoneOk(draft.phone);

  const role = ROLES.find((r) => r.key === me.role);
  const granted = new Set(role?.granted ?? []);
  const modules = CATALOG.map((m) => {
    const all = m.resources.flatMap((r) => r.permissions);
    return { label: m.label, total: all.length, on: all.filter((p) => granted.has(p[0])).length };
  });

  const go = (id: SectionId) => { setSec(id); storage.set(KEY_SEC, id); };
  const save = () => {
    setTouched(true);
    if (!draft.name.trim() || !phoneOk(draft.phone)) { go('dados'); return; }
    const v = { ...draft, name: draft.name.trim(), phone: draft.phone.trim(), title: draft.title.trim() };
    saveProfile(v); setDraft(v); setTouched(false);
    toast('Perfil atualizado');
  };
  const discard = () => { setDraft(saved); setTouched(false); };
  const onPhoto = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast('Escolha uma imagem (JPG ou PNG)'); return; }
    try { set('photo', await shrink(f)); } catch { toast('Não foi possível ler essa imagem'); }
  };
  const set2fa = (on: boolean) => { saveProfile({ twoFactor: on }); toast(on ? 'Verificação em duas etapas ativada' : 'Verificação em duas etapas desativada'); };

  const summary = (id: SectionId) => {
    switch (id) {
      case 'dados': return draft.title.trim() || draft.name;
      case 'seguranca': return me.twoFactor ? 'Duas etapas ativa' : 'Duas etapas desligada';
      case 'sessoes': return sessions.length === 1 ? 'Só esta sessão' : `${sessions.length} sessões`;
      case 'notificacoes': {
        const n = [draft.notifyAlerts, draft.notifyAssigned, draft.soundCritical, draft.dailyDigest].filter(Boolean).length;
        return n === 0 ? 'Desligadas' : `${n} de 4 ligadas`;
      }
      case 'acesso': return `${role?.label ?? me.role} · ${granted.size} permissões`;
    }
  };

  return (
    <div className="dv st pf">
      <div className="dv-main">
        <PageHeader title={screen.label} icon={screen.icon} description={screen.description} />

        <div className="dv-body st-body">
          <div className="st-split">
            <div className="pf-side">
              <section className="dv-tcard is-t2 pf-card" aria-label="Seu perfil">
                <Avatar initials={profileInitials(me.name)} photo={me.photo} size={56} online />
                <div className="pf-card__who">
                  <b>{me.name}</b>
                  <span>{me.email}</span>
                </div>
                <div className="pf-card__tags">
                  <Badge tone="success">{me.team} · {me.role}</Badge>
                </div>
              </section>

              <nav className="dv-tcard is-t2 st-nav" aria-label="Seções do perfil">
                {SECTIONS.map((s) => {
                  const dirty = dirtySecs.includes(s);
                  return (
                    <button key={s.id} type="button" className={`st-nav__item${s.id === sec ? ' is-sel' : ''}`} aria-current={s.id === sec ? 'page' : undefined} onClick={() => go(s.id)}>
                      <span className="st-nav__ic"><Icon name={s.icon} size={16} /></span>
                      <span className="st-nav__txt">
                        <b>{s.label}{dirty && <i className="us-rl__dirty" title="Alterações não salvas" />}</b>
                        <span>{summary(s.id)}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <section className="dv-tcard is-t2 us-rd st-panel" aria-labelledby="pf-title">
              <header className="us-rd__head">
                <span className="us-rd__ic"><Icon name={cur.icon} size={16} /></span>
                <div className="us-rd__title">
                  <h2 id="pf-title">{cur.label}</h2>
                  <p>{cur.description}</p>
                </div>
              </header>

              <div className="st-panel__body">
                {sec === 'dados' && (
                  <>
                    <Row label="Foto" hint="Aparece no menu, nos registros de ações e para quem trabalha com você. JPG ou PNG.">
                      <div className="pf-photo">
                        <Avatar initials={profileInitials(draft.name)} photo={draft.photo} size={48} />
                        <Button icon="upload" onClick={() => fileRef.current?.click()}>{draft.photo ? 'Trocar' : 'Enviar foto'}</Button>
                        {draft.photo && <Button icon="trash" className="is-danger-ghost" onClick={() => set('photo', '')} aria-label="Remover foto">Remover</Button>}
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                      </div>
                    </Row>
                    <Row label="Nome" hint="Nome completo, como aparece para a equipe." id="pf-name">
                      <label className={`dv-field pf-in${nameErr ? ' is-err' : ''}`}>
                        <span className="nx-input"><input value={draft.name} aria-labelledby="pf-name" onChange={(e) => set('name', e.target.value)} onBlur={() => setTouched(true)} /></span>
                        {nameErr && <span className="dv-field__h">Informe o nome.</span>}
                      </label>
                    </Row>
                    <Row label="Cargo" hint="Opcional. Ajuda a equipe a saber com quem falar." id="pf-title-l">
                      <label className="dv-field pf-in">
                        <span className="nx-input"><input value={draft.title} placeholder="Ex.: Operador de monitoramento" aria-labelledby="pf-title-l" onChange={(e) => set('title', e.target.value)} /></span>
                      </label>
                    </Row>
                    <Row label="Telefone" hint="Usado para contato em ocorrências e para recuperar o acesso." id="pf-phone">
                      <label className={`dv-field pf-in${phoneErr ? ' is-err' : ''}`}>
                        <span className="nx-input"><input type="tel" value={draft.phone} placeholder="(41) 90000-0000" aria-labelledby="pf-phone" onChange={(e) => set('phone', e.target.value)} onBlur={() => setTouched(true)} /></span>
                        {phoneErr && <span className="dv-field__h">Informe o telefone com DDD.</span>}
                      </label>
                    </Row>
                    <Row label={<>E-mail <Icon name="lock" size={14} className="pf-lock" /></>} hint="É o seu login. Para trocar, fale com um administrador.">
                      <span className="st-ro">{me.email}</span>
                    </Row>
                    <Row label={<>Lotação <Icon name="lock" size={14} className="pf-lock" /></>} hint="Definida pela administração do cliente.">
                      <span className="st-ro">{me.unit}</span>
                    </Row>
                  </>
                )}

                {sec === 'seguranca' && (
                  <>
                    <Row label="Senha" hint={`Alterada ${pwChangedAt}. Use pelo menos 10 caracteres, com letra maiúscula e número.`}>
                      <Button icon="lock" onClick={() => setPwOpen(true)}>Alterar senha</Button>
                    </Row>
                    <Row label={<>Verificação em duas etapas {me.twoFactor ? <Badge tone="success">Ativa</Badge> : <Badge tone="warning">Desligada</Badge>}</>}
                      hint="Além da senha, pede um código do aplicativo autenticador ao entrar em um aparelho novo.">
                      <Switch label="Verificação em duas etapas" checked={me.twoFactor} onChange={(v) => (v ? set2fa(true) : setConfirm2fa(true))} />
                    </Row>
                    <Row label="Último acesso" hint="Se não reconhecer, altere a senha e encerre as outras sessões.">
                      <span className="st-ro">Hoje, 08:02 · Chrome · Curitiba, PR</span>
                    </Row>
                    <p className="st-note"><Icon name="infoFill" size={14} />Suas ações ficam registradas em Logs do sistema, com seu nome.</p>
                  </>
                )}

                {sec === 'sessoes' && (
                  <>
                    <ul className="lc-dlist pf-sessions">
                      {sessions.map((s) => (
                        <li key={s.id}>
                          <span className="dv-kind"><Icon name={s.icon} size={16} /></span>
                          <span className="dv-name"><b>{s.device}</b><span>{s.where}</span></span>
                          <span className="pf-when">{s.current ? <Badge tone="success">Esta sessão</Badge> : s.when}</span>
                          {!s.current && (
                            <Button onClick={() => { setSessions((x) => x.filter((y) => y.id !== s.id)); toast(`Sessão encerrada: ${s.device}`); }}>Encerrar</Button>
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className="pf-sessions__foot">
                      <span className="st-row__h">Encerrar pede login de novo nesses aparelhos.</span>
                      <span className="dv-tools__sp" />
                      <Button icon="fold" disabled={sessions.length < 2} onClick={() => setEndAll(true)}>Encerrar outras sessões</Button>
                    </div>
                  </>
                )}

                {sec === 'notificacoes' && (
                  <>
                    <Row label="Alertas de vigilância" hint="Aviso no sistema quando chegar alerta de face, placa ou vídeo.">
                      <Switch label="Alertas de vigilância" checked={draft.notifyAlerts} onChange={(v) => set('notifyAlerts', v)} />
                    </Row>
                    <Row label="Ocorrências atribuídas a mim" hint="Aviso no sistema e por e-mail quando alguém encaminhar uma ocorrência para você.">
                      <Switch label="Ocorrências atribuídas a mim" checked={draft.notifyAssigned} onChange={(v) => set('notifyAssigned', v)} />
                    </Row>
                    <Row label="Som em alertas críticos" hint="Toca um som quando um alerta de prioridade alta chegar.">
                      <Switch label="Som em alertas críticos" checked={draft.soundCritical} onChange={(v) => set('soundCritical', v)} />
                    </Row>
                    <Row label="Resumo diário por e-mail" hint={<>Às 7h, para {me.email}.</>}>
                      <Switch label="Resumo diário por e-mail" checked={draft.dailyDigest} onChange={(v) => set('dailyDigest', v)} />
                    </Row>
                    <p className="st-note"><Icon name="infoFill" size={14} />Os avisos da central para o cliente todo ficam em Configurações.</p>
                  </>
                )}

                {sec === 'acesso' && (
                  <>
                    <div className="us-rd__sum pf-sum">
                      <div className="us-rd__big"><b>{granted.size}</b><span>de {TOTAL} permissões</span></div>
                      <div className="pf-sum__role">
                        <span className={`nx-badge us-role is-${roleTone(me.role)}`}>{role?.label ?? me.role}</span>
                        <span className="us-none">{role?.plane === 'platform' ? 'Plataforma' : 'Cliente'} · {me.team}</span>
                      </div>
                      <p className="us-rd__note"><Icon name="infoFill" size={14} />Somente leitura. Para mudar seu papel, fale com um administrador do cliente.</p>
                    </div>
                    <ul className="pf-mods">
                      {modules.map((m) => (
                        <li key={m.label} className={m.on ? '' : 'is-none'}>
                          <span className="pf-mods__l">{m.label}</span>
                          <span className="pf-mods__bar" aria-hidden><i style={{ width: `${(m.on / m.total) * 100}%` }} /></span>
                          <span className="pf-mods__n">{m.on ? `${m.on} de ${m.total}` : 'Sem acesso'}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pf-sessions__foot">
                      <span className="dv-tools__sp" />
                      <Button icon="shield" onClick={() => nav('/usuarios')}>Ver papéis e permissões</Button>
                    </div>
                  </>
                )}
              </div>

              {(cur.fields.length > 0 || dirtyKeys.length > 0) && (
                <footer className="us-rd__foot">
                  {dirtyKeys.length > 0
                    ? <span className="us-rd__pending"><i />Alterações não salvas{dirtySecs.length > 1 ? ` em ${dirtySecs.length} seções` : dirtySecs[0] && dirtySecs[0].id !== sec ? ` em ${dirtySecs[0].label}` : ''}</span>
                    : <span className="us-rd__saved">Nenhuma alteração pendente</span>}
                  <span className="dv-tools__sp" />
                  <Button disabled={!dirtyKeys.length} onClick={discard}>Descartar</Button>
                  <Button variant="primary" icon="check" disabled={!dirtyKeys.length} onClick={save}>Salvar</Button>
                </footer>
              )}
            </section>
          </div>
        </div>
      </div>

      {pwOpen && <PasswordSheet onClose={() => setPwOpen(false)} onSave={() => { setPwOpen(false); setPwChangedAt('agora há pouco'); toast('Senha alterada'); }} />}
      {confirm2fa && (
        <ConfirmDialog type="warning" title="Desligar a verificação em duas etapas?" text="Sua conta fica protegida só pela senha. Você pode ligar de novo a qualquer momento."
          confirm="Desligar" onCancel={() => setConfirm2fa(false)} onConfirm={() => { setConfirm2fa(false); set2fa(false); }} />
      )}
      {endAll && (
        <ConfirmDialog title="Encerrar as outras sessões?" text={`${sessions.length - 1} ${sessions.length - 1 === 1 ? 'aparelho vai' : 'aparelhos vão'} pedir login de novo. Esta sessão continua aberta.`}
          confirm="Encerrar" onCancel={() => setEndAll(false)} onConfirm={() => { setEndAll(false); setSessions((x) => x.filter((y) => y.current)); toast('Outras sessões encerradas'); }} />
      )}
    </div>
  );
}

/** Alterar senha: atual, nova (com medidor de força) e repetição. */
function PasswordSheet({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<{ cur?: string; pw?: string; pw2?: string }>({});
  const strong = /[A-Z]/.test(pw) && /\d/.test(pw) && pw.length >= 10;
  const submit = () => {
    const e: typeof err = {};
    if (!cur) e.cur = 'Informe a senha atual';
    if (!strong) e.pw = 'A nova senha não atende aos critérios';
    else if (pw === cur) e.pw = 'Use uma senha diferente da atual';
    if (strong && pw2 !== pw) e.pw2 = 'As senhas não conferem';
    setErr(e);
    if (!Object.keys(e).length) onSave();
  };
  const type = show ? 'text' : 'password';
  return (
    <Sheet eyebrow="Senha e segurança" title="Alterar senha" width={460} onClose={onClose} onSubmit={submit}
      footer={<><Button onClick={onClose}>Cancelar</Button><span className="dv-tools__sp" /><button type="submit" className="nx-btn nx-btn--primary">Alterar senha</button></>}>
      <div className="us-fields">
        <label className={`dv-field${err.cur ? ' is-err' : ''}`}>
          <span className="dv-field__l">Senha atual</span>
          <span className="nx-input us-in">
            <input autoFocus type={type} autoComplete="current-password" value={cur} onChange={(e) => { setCur(e.target.value); setErr((x) => ({ ...x, cur: undefined })); }} />
            <button type="button" className="us-eye" aria-label={show ? 'Ocultar senhas' : 'Mostrar senhas'} onClick={() => setShow((x) => !x)}><Icon name={show ? 'eyeOff' : 'eye'} size={16} /></button>
          </span>
          {err.cur && <span className="dv-field__h">{err.cur}</span>}
        </label>
        <div className={`dv-field${err.pw ? ' is-err' : ''}`}>
          <label className="dv-field__l" htmlFor="pf-newpw">Nova senha</label>
          <span className="nx-input us-in"><input id="pf-newpw" type={type} autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr((x) => ({ ...x, pw: undefined })); }} /></span>
          <Strength pw={pw} />
          {err.pw && <span className="dv-field__h">{err.pw}</span>}
        </div>
        <label className={`dv-field${err.pw2 ? ' is-err' : ''}`}>
          <span className="dv-field__l">Repetir nova senha</span>
          <span className="nx-input us-in"><input type={type} autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.target.value); setErr((x) => ({ ...x, pw2: undefined })); }} /></span>
          {(err.pw2 || (pw2 && pw2 === pw)) && <span className={`dv-field__h${!err.pw2 ? ' us-ok' : ''}`}>{err.pw2 ?? 'As senhas conferem'}</span>}
        </label>
        <p className="us-hint">Ao alterar, as outras sessões continuam abertas. Para sair delas, use Sessões ativas.</p>
      </div>
    </Sheet>
  );
}
