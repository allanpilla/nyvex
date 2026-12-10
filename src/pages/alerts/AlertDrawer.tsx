import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert as Note, Button, Checkbox, Combobox, Icon, IconButton, Menu, NavItem, Select, Tabs } from '../../ds/components';
import { copy } from '../devices/parts';
import { FaceImg } from '../faces/FaceImg';
import { ago, CAMS, camName, FP_REASONS, fullDate, hm, hms, KIND, ME, OUTCOMES, PRIO_LABEL, span, STATUS_LABEL, subtitle, title, USERS, when, type Alert, type Group } from './data';
import { Thumb } from './Thumb';
import { camOfAlert } from '../dashboard/data';
import { Box } from '../identity/parts';
import { RouteMap } from '../identity/RouteMap';
import { Plate } from '../traits/VehicleResults';
import { Vehicle } from '../traits/Vehicle';
import { CarPhoto, plateSeed } from '../plates/PlateShot';
import { BrandMark, useVehicleLook, type Look } from '../plates/look';
import { VCOLOR } from '../traits/vehicles';
import type { VColor, VType } from '../traits/vehicles';
import '../identity/identity.css';
import '../traits/traits.css';
import '../plates/plates.css';

export type Act =
  | { type: 'ack' }
  | { type: 'reopen' }
  | { type: 'fp'; reason: string; reeval: boolean; note: string }
  | { type: 'close'; outcome: string; note: string }
  | { type: 'fwd'; to: string; note: string };

/** Aplica uma ação da ficha a um alerta (a mesma regra na Fila e no pop-up aberto pela watchlist). */
export function applyAct(x: Alert, a: Act, t: number): Alert {
  // Em seleções mistas (aba Encaminhados), cada ação só vale para quem está na situação certa.
  if ((a.type === 'ack' && x.status !== 'pendente') || ((a.type === 'fp' || a.type === 'close' || a.type === 'fwd') && x.status === 'encerrado') || (a.type === 'reopen' && x.status !== 'encerrado')) return x;
  if (a.type === 'ack') return { ...x, status: 'reconhecido', ackBy: ME, ackAt: t };
  if (a.type === 'fp') return { ...x, status: 'encerrado', closedBy: ME, closedAt: t, outcome: 'Falso positivo', fpReason: a.reason, reeval: a.reeval, justification: a.note };
  if (a.type === 'close') return { ...x, status: 'encerrado', closedBy: ME, closedAt: t, outcome: a.outcome, justification: a.note };
  if (a.type === 'reopen') return { ...x, status: 'pendente', ackBy: undefined, ackAt: undefined, closedBy: undefined, closedAt: undefined, outcome: undefined, justification: undefined, fpReason: undefined, reeval: undefined };
  return { ...x, fwdBy: ME, fwdTo: a.to, fwdNote: a.note, fwdAt: t };
}

type Props = {
  startForm?: Form; onClip: () => void; g: Group; now: number; pos?: [number, number]; onPrev?: () => void; onNext?: () => void; onClose: () => void; onAct: (a: Act) => void; toast: (m: string) => void;
  /** Avistamentos do mesmo alvo (pessoa, placa) ou do próprio grupo, do mais antigo para o mais recente. */
  seen: Alert[];
  /** Página inteira em vez de painel. */
  page?: boolean; onExpand?: () => void; onNewTab: () => void;
};
export type Form = null | 'fp' | 'close' | 'fwd';

/** Detalhe do alerta (ou do grupo de repetidos): em painel por cima da fila ou em página inteira. */
export function AlertDrawer({ startForm = null, onClip, g, now, pos, onPrev, onNext, onClose, onAct, toast, seen, page, onExpand, onNewTab }: Props) {
  const navigate = useNavigate();
  const a = g.head;
  const c = CAMS[a.cam];
  const n = g.items.length;
  const [more, setMore] = useState<HTMLElement | null>(null);
  const [form, setForm] = useState<Form>(startForm);
  const [reason, setReason] = useState(FP_REASONS[3]);
  const [reeval, setReeval] = useState(true);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [note2, setNote] = useState('');
  const [to, setTo] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [tab, setTab] = useState<'resumo' | 'visto' | 'historico'>('resumo');
  const pend = a.status === 'pendente';
  const all = n > 1 ? ` (${n})` : '';

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || document.querySelector('.nx-menu, .nx-smodal')) return;
      if (document.querySelector('.al-cmodal')) return;
      if (e.key === 'Escape') { e.preventDefault(); if (form) setForm(null); else onClose(); }
      if (!form && pend && (e.key === 'a' || e.key === 'A')) onAct({ type: 'ack' });
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose, onAct, form, pend]);

  const openForm = (f: Form) => { setForm(form === f ? null : f); setTried(false); setNote(''); };
  const submit = () => {
    setTried(true);
    if (form === 'fp') { if (!note2.trim()) return; onAct({ type: 'fp', reason, reeval, note: note2.trim() }); }
    if (form === 'close') { if (!outcome || !note2.trim()) return; onAct({ type: 'close', outcome, note: note2.trim() }); }
    if (form === 'fwd') { if (!to) return; onAct({ type: 'fwd', to, note: note2.trim() }); setForm(null); }
  };

  const trail: [string, string, number][] = [
    ...(a.closedAt ? [[`Encerrado por ${a.closedBy}`, a.outcome!, a.closedAt] as [string, string, number]] : []),
    ...(a.fwdAt ? [[`Encaminhado a ${a.fwdTo}`, a.fwdNote || 'Sem nota', a.fwdAt] as [string, string, number]] : []),
    ...(a.ackAt ? [[`Reconhecido por ${a.ackBy}`, '', a.ackAt] as [string, string, number]] : []),
    [n > 1 ? `${n} ocorrências agrupadas` : 'Alerta criado', n > 1 ? `Primeira às ${hms(g.first)}` : 'Pelo motor de análise', g.last],
  ];
  trail.sort((x, y) => y[2] - x[2]);

  const media = (
    <div className={`al-media is-${a.kind}`}>
      {a.kind === 'face' && a.seed != null ? (
        <>
          <figure><FaceImg seed={a.seed} night={false} alt="Captura" /><figcaption>Captura · {hms(a.at)}</figcaption></figure>
          <figure className="is-ref"><FaceImg seed={a.seed} night={false} alt="Foto do cadastro" /><figcaption>Cadastro</figcaption></figure>
          <button type="button" className="al-cline" onClick={onClip}><span className="al-clip__play is-sm"><Icon name="play" size={12} /></span><b>Clipe 20 s</b><span>10 s antes e depois · {hms(a.at)}</span></button>
        </>
      ) : a.kind === 'placa' ? (
        <button type="button" className="al-clip is-plate" onClick={onClip} aria-label={`Ver clipe da placa ${a.plate}`}>
          <span className="al-clip__grid" />
          <PlateShot a={a} lg />
          <span className="al-clip__meta"><span className="al-clip__play is-sm"><Icon name="play" size={12} /></span>Clipe 20 s · {hms(a.at)}</span>
        </button>
      ) : (
        <button type="button" className="al-clip" onClick={() => (a.kind === 'camera' ? toast('Câmera sem vídeo: não há clipe') : onClip())}>
          <span className="al-clip__grid" />
          {a.kind === 'camera' ? <Icon name="nosignal" size={28} /> : <span className="al-clip__play"><Icon name="play" size={18} /></span>}
          <span className="al-clip__meta">{a.kind === 'camera' ? `Sem vídeo há ${a.mins} min` : `Clipe 20 s · ${hms(a.at)}`}</span>
        </button>
      )}
    </div>
  );

  const note = (a.kind === 'face' || a.kind === 'placa') && (
    <Note type="warning" title={a.kind === 'face' ? `Match ${a.score}%` : `Leitura ${a.score}% · ${a.list}`}>
      {a.kind === 'face' ? `Lista “${a.list}”.` : 'Confira a placa no clipe antes de agir.'}
    </Note>
  );

  const acts = a.status !== 'encerrado' ? (
    <div className="al-acts">
      {pend && <Button variant="primary" icon="check" onClick={() => onAct({ type: 'ack' })}>Reconhecer{all}</Button>}
      <Button className={form === 'close' ? 'is-active' : undefined} onClick={() => openForm('close')}>Encerrar</Button>
      <Button className={form === 'fp' ? 'is-active' : undefined} onClick={() => openForm('fp')}>Falso positivo</Button>
      <span className="dv-tools__sp" />
      <IconButton icon="more" label="Mais ações" onClick={(e) => setMore(more ? null : e.currentTarget)} tipPlace="bottom" />
    </div>
  ) : (
    <div className="al-acts">
      <Button icon="replay" onClick={() => onAct({ type: 'reopen' })}>Reabrir{all}</Button>
      <span className="dv-tools__sp" />
      <IconButton icon="more" label="Mais ações" onClick={(e) => setMore(more ? null : e.currentTarget)} tipPlace="bottom" />
    </div>
  );

  const formEl = form && (
    <section className="al-form" aria-label={form === 'fp' ? 'Falso positivo' : form === 'close' ? 'Encerrar com desfecho' : 'Encaminhar'}>
      {form === 'fp' && (
        <>
          <div className="dv-field"><span className="dv-field__l">Causa-raiz do falso positivo</span>
            <Select label="Causa-raiz do falso positivo" value={reason} onChange={setReason} options={FP_REASONS.map((r) => ({ value: r, label: r }))} />
          </div>
          <Checkbox label="Enviar para reavaliação do modelo" checked={reeval} onChange={setReeval}><span className="al-chk">Enviar para reavaliação do modelo</span></Checkbox>
          <label className={`dv-field${tried && !note2.trim() ? ' is-err' : ''}`}><span className="dv-field__l">Justificativa<i>*</i></span>
            <textarea className="nx-textarea" value={note2} onChange={(e) => setNote(e.target.value)} placeholder="O que foi verificado e por que é falso positivo" />
            {tried && !note2.trim() && <span className="dv-field__h">Obrigatória para encerrar.</span>}
          </label>
        </>
      )}
      {form === 'close' && (
        <>
          <div className={`dv-field${tried && !outcome ? ' is-err' : ''}`}><span className="dv-field__l">Desfecho<i>*</i></span>
            <Select label="Desfecho" value={outcome ?? ''} onChange={setOutcome} invalid={tried && !outcome} options={OUTCOMES.map((o) => ({ value: o, label: o }))} />
          </div>
          <label className={`dv-field${tried && !note2.trim() ? ' is-err' : ''}`}><span className="dv-field__l">Justificativa<i>*</i></span>
            <textarea className="nx-textarea" value={note2} onChange={(e) => setNote(e.target.value)} placeholder="O que foi verificado e o que foi feito" />
            {tried && !note2.trim() && <span className="dv-field__h">Obrigatória para encerrar.</span>}
          </label>
        </>
      )}
      {form === 'fwd' && (
        <>
          <div className={`dv-field${tried && !to ? ' is-err' : ''}`}><span className="dv-field__l">Para</span>
            <Combobox label="Encaminhar para" value={to} onChange={setTo} placeholder="Operador ou equipe" options={USERS.map((u) => ({ value: u, label: u }))} />
          </div>
          <label className="dv-field"><span className="dv-field__l">Nota <span className="al-opt">opcional</span></span>
            <textarea className="nx-textarea" value={note2} onChange={(e) => setNote(e.target.value)} placeholder="Contexto para quem recebe" />
          </label>
        </>
      )}
      {page && <div className="al-form__foot">
        <span className="al-form__hint">{form === 'fwd' ? 'Continua pendente, agora com responsável.' : n > 1 ? `Vale para as ${n} ocorrências do grupo.` : 'Vai para Encerrados.'}</span>
        <Button onClick={() => setForm(null)}>Cancelar</Button>
        <Button variant="primary" onClick={submit}>{form === 'fwd' ? 'Encaminhar' : 'Encerrar'}</Button>
      </div>}
    </section>
  );

  const info = (
    <dl className="dv-info">
      <div className="dv-info__row"><dt>Tipo</dt><dd>{KIND[a.kind].label}</dd></div>
      <div className="dv-info__row"><dt>Prioridade</dt><dd><span className={`al-pdot is-${KIND[a.kind].prio}`}><i />{PRIO_LABEL[KIND[a.kind].prio]}</span></dd></div>
      <div className="dv-info__row"><dt>Detalhe</dt><dd>{subtitle(a)}</dd></div>
      {a.kind === 'placa' && <VehicleRows a={a} />}
      <div className="dv-info__row"><dt>Câmera</dt><dd>{camName(c)}{!c.name && <span className="al-muted"> · sem nome cadastrado</span>}</dd></div>
      <div className="dv-info__row"><dt>Local</dt><dd>{c.local}</dd></div>
      <div className="dv-info__row"><dt>{n > 1 ? 'Última' : 'Criado em'}</dt><dd>{fullDate(g.last)}</dd></div>
      {n > 1 && <div className="dv-info__row"><dt>Primeira</dt><dd>{fullDate(g.first)} · {span(g.first, g.last)}</dd></div>}
      <div className="dv-info__row"><dt>Situação</dt><dd>{STATUS_LABEL[a.status]}</dd></div>
      {a.fpReason && <div className="dv-info__row"><dt>Motivo</dt><dd>{a.fpReason}{a.reeval ? ' · enviado para reavaliação' : ''}</dd></div>}
      {a.justification && <div className="dv-info__row"><dt>Justificativa</dt><dd className="al-wrap">{a.justification}</dd></div>}
      <div className="dv-info__row"><dt>ID</dt><dd><button type="button" className="dv-copyval is-mono" onClick={() => copy(a.id, toast, 'ID copiado')}><span>{a.id}</span><Icon name="copy" size={14} /></button></dd></div>
    </dl>
  );

  const grouped = n > 1 && (
    <section className="dv-sec">
      <div className="dv-sec__head"><h3>Ocorrências agrupadas</h3><span className="al-muted">{n} · mesma câmera, intervalo menor que 20 min</span></div>
      <ol className="al-occ">
        {(showAll ? g.items : g.items.slice(0, 6)).map((x: Alert) => (
          <li key={x.id}><span className="is-mono">{hms(x.at)}</span><span>{ago(x.at, now)}</span><button type="button" onClick={onClip}><Icon name="play" size={12} />Clipe</button></li>
        ))}
      </ol>
      {n > 6 && <button type="button" className="al-link" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Mostrar menos' : `Ver todas as ${n}`}</button>}
    </section>
  );

  const trailEl = (
    <section className="dv-sec">
      <div className="dv-sec__head"><h3>Trilha</h3></div>
      <ol className="al-trail">
        {trail.map(([t, d, at]) => <li key={t + at}><i /><span><b>{t}</b>{d && <span>{d}</span>}</span><time>{ago(at, now)}</time></li>)}
      </ol>
    </section>
  );

  const menu = more && (
    <Menu anchor={more} onClose={() => setMore(null)}>
      {a.status !== 'encerrado' && <NavItem role="menuitem" icon="share" label={a.fwdTo ? 'Encaminhar de novo…' : 'Encaminhar…'} onClick={() => { setMore(null); openForm('fwd'); }} />}
      {!page && onExpand && <NavItem role="menuitem" icon="expand" label="Abrir em página inteira" onClick={() => { setMore(null); onExpand(); }} />}
      <NavItem role="menuitem" icon="external" label="Abrir em nova aba" onClick={() => { setMore(null); onNewTab(); }} />
      <div className="nx-menu__sep" />
      <NavItem role="menuitem" icon="tv" label="Ver câmera no mural" onClick={() => { setMore(null); navigate('/mural-de-video'); toast(`Abra ${camName(c)} no mural`); }} />
      {a.kind === 'face' && <NavItem role="menuitem" icon="eye" label="Abrir watchlist" onClick={() => { setMore(null); navigate('/listas-de-observacao'); }} />}
      <NavItem role="menuitem" icon="ocor" label="Abrir ocorrência" onClick={() => { setMore(null); toast('Ocorrências · ainda não desenhada no protótipo'); }} />
      <div className="nx-menu__sep" />
      <NavItem role="menuitem" icon="copy" label="Copiar ID da câmera" onClick={() => { setMore(null); copy(c.id, toast, 'ID da câmera copiado'); }} />
      {a.status === 'reconhecido' && a.ackBy === ME && <NavItem role="menuitem" icon="replay" label="Devolver à fila" onClick={() => { setMore(null); onAct({ type: 'reopen' }); }} />}
    </Menu>
  );

  const heading = a.kind === 'placa' ? `Placa ${a.plate}` : title(a);

  // Página inteira: mesma ficha, com a imagem e o mapa grandes e os dados à direita (como a ficha da pessoa).
  if (page) {
    return (
      <div className="idp alp">
        <header className="nx-ph-head idp-head">
          <IconButton icon="arrowLeft" label="Voltar para a fila" onClick={onClose} tipPlace="bottom" />
          <Thumb a={a} lg />
          <div className="nx-ph-head__text">
            <h1>{a.kind === 'placa' ? <span className="alp-plate">{a.plate}</span> : heading}</h1>
            <p className="idp-sub"><span>{KIND[a.kind].label}</span><span className={`alp-st is-${a.status}`}>{STATUS_LABEL[a.status]}</span><span>{camName(c)} · {when(g.last, now)}</span>{n > 1 && <span>{n} ocorrências agrupadas</span>}</p>
          </div>
          <div className="nx-ph-head__actions">
            <IconButton icon="external" label="Abrir em nova aba" onClick={onNewTab} tipPlace="bottom" />
            {acts}
          </div>
        </header>
        <div className="idp-body">
          <div className="idp-main">
            <div className="idp-content alp-content">
              {formEl}
              <div className={`alp-hero is-${a.kind}`}>{media}</div>
              <Box title="Onde foi visto" icon="map" sub={seenSub(seen)} n={seen.length}>
                <SeenMap seen={seen} now={now} big />
              </Box>
            </div>
          </div>
          <aside className="idp-side" aria-label="Detalhes do alerta">
            {note}
            {info}
            {grouped}
            {trailEl}
          </aside>
        </div>
        {menu}
      </div>
    );
  }

  return (
    <aside className="dv-drawer al-drawer" aria-label="Detalhe do alerta">
      <header className="dv-drawer__head">
        <Thumb a={a} lg />
        <div className="dv-drawer__title">
          <h2>{heading}</h2>
          <p>{a.kind === 'face' || a.kind === 'placa' ? `${KIND[a.kind].label} · ${camName(c)}` : `${camName(c)} · ${c.local}`}</p>
        </div>
        {pos && <span className="al-nav">
          <IconButton icon="chevron" className="al-up" label="Anterior" shortcut="↑" onClick={onPrev} tipPlace="bottom" />
          <span>{pos[0]}/{pos[1].toLocaleString('pt-BR')}</span>
          <IconButton icon="chevron" label="Próximo" shortcut="↓" onClick={onNext} tipPlace="bottom" />
        </span>}
        {onExpand && <IconButton icon="expand" label="Abrir em página inteira" onClick={onExpand} tipPlace="bottom" />}
        <IconButton icon="close" label="Fechar painel" shortcut="Esc" onClick={onClose} tipPlace="bottom" />
      </header>

      <Tabs label="Seções" value={tab} onChange={(t) => { setTab(t); setForm(null); }} className="lc-tabs" options={[
        { value: 'resumo', label: 'Resumo' },
        { value: 'visto', label: 'Onde foi visto', count: seen.length },
        { value: 'historico', label: 'Histórico', count: n > 1 ? n : undefined },
      ]} />

      <div className="dv-drawer__body" key={form ? `form-${form}` : tab}>
        {form ? (
          <>
            <h3 className="al-ftitle">{form === 'fp' ? 'Encerrar como falso positivo' : form === 'close' ? 'Encerrar com desfecho' : 'Encaminhar alerta'}</h3>
            {formEl}
          </>
        ) : tab === 'resumo' ? (
          <>
            {media}
            {note}
            {info}
          </>
        ) : tab === 'visto' ? (
          <section className="dv-sec">
            <div className="dv-sec__head"><h3>Câmeras onde foi visto</h3><span className="al-muted">{seenSub(seen)}</span></div>
            <SeenMap seen={seen} now={now} full />
          </section>
        ) : (
          <>
            {grouped}
            {trailEl}
          </>
        )}
      </div>

      {/* Ações no rodapé, como nos outros painéis. Com um formulário aberto, o rodapé vira Cancelar + confirmar. */}
      <footer className="dv-drawer__foot al-dfoot">
        {form ? (
          <>
            <span className="al-form__hint">{form === 'fwd' ? 'Continua pendente, agora com responsável.' : n > 1 ? `Vale para as ${n} ocorrências do grupo.` : 'Vai para Encerrados.'}</span>
            <Button onClick={() => setForm(null)}>Cancelar</Button>
            <Button variant="primary" onClick={submit}>{form === 'fwd' ? 'Encaminhar' : 'Encerrar'}</Button>
          </>
        ) : a.status !== 'encerrado' ? (
          <>
            {pend && <Button variant="primary" icon="check" className="al-dfoot__main" onClick={() => onAct({ type: 'ack' })}>Reconhecer{all}</Button>}
            <Button onClick={() => openForm('close')}>Encerrar</Button>
            <Button onClick={() => openForm('fp')}>Falso positivo</Button>
            <IconButton icon="more" label="Mais ações" onClick={(e) => setMore(more ? null : e.currentTarget)} tipPlace="top" />
          </>
        ) : (
          <>
            <Button variant="primary" icon="replay" className="al-dfoot__main" onClick={() => onAct({ type: 'reopen' })}>Reabrir{all}</Button>
            <IconButton icon="more" label="Mais ações" onClick={(e) => setMore(more ? null : e.currentTarget)} tipPlace="top" />
          </>
        )}
      </footer>
      {menu}
    </aside>
  );
}

/* ───────────── peças ───────────── */

const seenSub = (seen: Alert[]) => {
  const cams = new Set(seen.map((x) => x.cam)).size;
  return `${seen.length} ${seen.length === 1 ? 'avistamento' : 'avistamentos'} · ${cams} ${cams === 1 ? 'câmera' : 'câmeras'}`;
};

/** Mapa do campus com as câmeras onde a pessoa, a placa ou o evento foi visto, na ordem do tempo. */
function SeenMap({ seen, now, big, full }: { seen: Alert[]; now: number; big?: boolean; full?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  // Do mais antigo para o mais recente, só o que tem câmera no mapa; no painel, os últimos 8.
  const placed = useMemo(() => seen.map((a) => ({ a, cam: camOfAlert(a) })).filter((x) => x.cam).slice(big ? -20 : -8), [seen, big]);
  const stops = useMemo(() => placed.map(({ a, cam }) => ({ camId: cam!.id, label: camName(CAMS[a.cam]), time: hm(a.at) })), [placed]);
  const off = seen.length - seen.filter((a) => camOfAlert(a)).length;
  const list = [...placed].map((x, i) => ({ ...x, i })).reverse();
  return (
    <div className={`al-seen${big ? ' is-big' : ''}`}>
      <div className="al-seen__map"><RouteMap stops={stops} active={active} onPick={setActive} /></div>
      <ol className="idp-seq al-seen__list">
        {(big || full ? list : list.slice(0, 3)).map(({ a, i }) => (
          <li key={a.id} className={active === i ? 'is-on' : undefined}>
            <button type="button" onClick={() => setActive(active === i ? null : i)}>
              <span className="idp-seq__n">{i + 1}</span>
              <span className="dv-two"><b>{camName(CAMS[a.cam])}</b><span>{CAMS[a.cam].local}</span></span>
              <time title={fullDate(a.at)}>{when(a.at, now)}</time>
            </button>
          </li>
        ))}
      </ol>
      {!big && !full && list.length > 3 && <span className="al-muted">E mais {list.length - 3} {list.length - 3 === 1 ? 'avistamento' : 'avistamentos'} no mapa.</span>}
      {off > 0 && <span className="al-muted">{off === seen.length ? 'Câmera sem posição no mapa: cadastre o local dela em Dispositivos.' : `${off} sem posição no mapa.`}</span>}
    </div>
  );
}

const VTYPES: VType[] = ['carro', 'sedan', 'suv', 'sedan', 'carro'];
const VCOLORS: VColor[] = ['prata', 'preto', 'branco', 'cinza', 'vermelho', 'azul'];
const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
/** Veículo lido pela câmera LPR. O alerta não traz modelo nem cor; no protótipo saem da placa, sempre iguais. */
export const vehOf = (plate: string) => { const h = hash(plate); return { type: VTYPES[h % VTYPES.length], color: VCOLORS[(h >>> 3) % VCOLORS.length] }; };

/** Marca, modelo, tipo e cor do veículo do alerta, batendo com a foto. */
export function useAlertLook(a: Alert): Look {
  const v = vehOf(a.plate ?? '');
  const c = VCOLOR[v.color];
  return useVehicleLook({ plate: a.plate ?? '', shape: v.type === 'suv' ? 'suv' : 'carro', color: { name: c.label, hex: c.hex } }, plateSeed(a.plate ?? ''));
}

/** Leitura da placa: foto do veículo (ou ilustração, sem foto) com a placa Mercosul em destaque. */
export function PlateShot({ a, lg }: { a: Alert; lg?: boolean }) {
  const v = vehOf(a.plate ?? '');
  const look = useAlertLook(a);
  const src = look.src;
  return (
    <span className={`al-pshot${lg ? ' is-lg' : ''}${src ? ' has-photo' : ''}`}>
      {src ? <CarPhoto src={src} night={false} onError={look.onError} /> : <Vehicle type={v.type} colors={[v.color]} />}
      <span className="al-pshot__plate"><Plate plate={a.plate ?? ''} size={lg ? 'md' : 'sm'} /></span>
    </span>
  );
}

/** Linhas do veículo no Resumo de um alerta de placa: marca/modelo, tipo e cor. */
function VehicleRows({ a }: { a: Alert }) {
  const look = useAlertLook(a);
  return (
    <>
      <div className="dv-info__row"><dt>Veículo</dt><dd>{look.brand ? <span className="pl-vline is-brand"><BrandMark brand={look.brand} /><span><b>{look.brand}</b> {look.model}</span></span> : 'Modelo não reconhecido'}</dd></div>
      <div className="dv-info__row"><dt>Tipo de veículo</dt><dd>{look.type}</dd></div>
      {look.color && <div className="dv-info__row"><dt>Cor</dt><dd><span className="pl-vline__i"><i className="pl-dot" style={{ background: look.color.hex }} />{look.color.name}</span></dd></div>}
    </>
  );
}
