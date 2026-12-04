import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Icon, IconButton, PageHeader, useTooltip } from '../../ds/components';
import type { Screen } from '../../navigation';
import { useUi } from '../../lib/useUi';
import { PlateDrawer } from './PlateDrawer';
import { Plate, PlateShot } from './PlateShot';
import { FEED_MAX, initialReads, KIND_LABEL, makeRead, rand, SRC, hms, type Read } from './data';
import '../mural/mural.css';
import '../devices/devices.css';
import '../faces/faces.css';
import './plates.css';

/** Placas ao vivo: duplicada de Faces ao vivo. Grade de leituras de placa chegando em tempo real; detalhes no painel ao clicar. */
export function PlatesPage({ screen }: { screen: Screen }) {
  const { toast } = useUi();
  const [reads, setReads] = useState<Read[]>(() => initialReads(Date.now()));
  const [paused, setPaused] = useState(false);
  const [queued, setQueued] = useState<Read[]>([]);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const readsRef = useRef(reads); readsRef.current = reads;
  const queuedRef = useRef(queued); queuedRef.current = queued;

  // Feed ao vivo: novas leituras chegam em intervalos irregulares; pausado, elas ficam na fila.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const f = makeRead(Date.now(), rand, [...readsRef.current, ...queuedRef.current]);
      if (paused) setQueued((q) => [f, ...q].slice(0, FEED_MAX));
      else {
        setReads((l) => [f, ...l].slice(0, FEED_MAX));
        setFresh((s) => new Set(s).add(f.id));
        setTimeout(() => setFresh((s) => { const n = new Set(s); n.delete(f.id); return n; }), 1600);
      }
      t = setTimeout(tick, 2500 + rand() * 4500);
    };
    t = setTimeout(tick, 2500);
    return () => clearTimeout(t);
  }, [paused]);

  const resume = () => {
    setReads((l) => [...queued, ...l].slice(0, FEED_MAX));
    setFresh(new Set(queued.map((f) => f.id)));
    setTimeout(() => setFresh(new Set()), 1600);
    setQueued([]); setPaused(false);
    wallRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const open = openId ? reads.find((f) => f.id === openId) ?? null : null;

  return (
    <div className="mv fc pl">
      <div className="mv-main">
        <PageHeader
          title={screen.label}
          icon="car"
          actions={
            <>
              <Button icon={paused ? 'play' : 'pause'} className={paused ? 'is-active' : undefined} onClick={() => (paused ? resume() : setPaused(true))}>
                {paused ? 'Retomar' : 'Pausar'}
              </Button>
              <IconButton icon="expand" label="Tela cheia" tipPlace="bottom" onClick={() => wallRef.current?.requestFullscreen?.()} />
            </>
          }
        />

        <div className="fc-body">
          <div className="fc-wall" ref={wallRef}>
            <div className="fc-grid pl-grid">
              {reads.map((f) => <ReadCard key={f.id} f={f} fresh={fresh.has(f.id)} on={openId === f.id} onOpen={() => setOpenId(openId === f.id ? null : f.id)} />)}
            </div>
          </div>
        </div>
      </div>

      {open && createPortal(
        <div className="nx-sheet-back is-soft" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpenId(null); }}>
          <div className="nx-sheet dv-dsheet" style={{ width: 'min(480px, 100%)' }}>
            <PlateDrawer key={open.id} f={open} all={reads} onOpen={setOpenId} onClose={() => setOpenId(null)} toast={toast} />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

/* ───────────── card: recorte do veículo + placa lida + selo de alerta ───────────── */

function ReadCard({ f, fresh, on, onOpen }: { f: Read; fresh: boolean; on: boolean; onOpen: () => void }) {
  const s = SRC[f.src];
  const tip = useTooltip(f.kind === 'observacao' ? 'Veículo não cadastrado · em observação' : f.kind === 'watchlist' ? `Match: ${f.plate} · ${f.match!.list}` : '', undefined, f.kind !== 'comum', 'top');
  return (
    <button type="button" className={`fc-card pl-card is-${f.kind}${fresh ? ' is-fresh' : ''}${on ? ' is-on' : ''}`} onClick={onOpen}
      aria-label={`${KIND_LABEL[f.kind]}, placa ${f.plate}, ${s.name}, ${hms(f.at)}`}>
      <PlateShot r={f} night={s.ir} />
      {f.kind !== 'comum' && (
        <span className="fc-card__top">
          <span className={`fc-tag is-${f.kind}`} {...tip}>
            <Icon name={f.kind === 'watchlist' ? 'eye' : 'warn'} size={12} />
            <span className="fc-tag__l">{f.kind === 'watchlist' ? f.match!.list : 'Observação'}</span>
          </span>
        </span>
      )}
      <span className="pl-card__foot"><Plate plate={f.plate} size="sm" /></span>
    </button>
  );
}
