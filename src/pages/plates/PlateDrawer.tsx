import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, Icon, IconButton, Menu, NavItem } from '../../ds/components';
import { copy } from '../devices/parts';
import { Plate, PlateShot, plateSeed } from './PlateShot';
import { BrandMark, useVehicleLook } from './look';
import { DIR_LABEL, hms, KIND_LABEL, SRC, STATUS_LABEL, type Read } from './data';

type Props = { f: Read; all: Read[]; onOpen: (id: string) => void; onClose: () => void; toast: (m: string) => void };

/** Detalhe da leitura de placa: revisão do match, dados do veículo e outras passagens. */
export function PlateDrawer({ f, all, onOpen, onClose, toast }: Props) {
  const navigate = useNavigate();
  const [more, setMore] = useState<HTMLElement | null>(null);
  const [review, setReview] = useState<'procede' | 'descartado' | null>(null);
  const s = SRC[f.src];
  const look = useVehicleLook({ plate: f.plate, shape: f.shape, model: f.model, color: { name: f.color, hex: f.colorHex } }, plateSeed(f.plate));
  const same = all.filter((x) => x.plate === f.plate && x.id !== f.id).slice(0, 8);
  const fromSrc = all.filter((x) => x.src === f.src && x.id !== f.id && x.plate !== f.plate).slice(0, 8);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.nx-menu, .nx-smodal')) onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);

  const openVehicle = () => navigate(`/veiculos?placa=${f.plate}`);

  return (
    <aside className="dv-drawer fc-drawer" aria-label="Detalhe da leitura de placa">
      <header className="dv-drawer__head">
        <span className={`dv-kind is-lg fc-kind is-${f.kind}`}><Icon name={f.kind === 'watchlist' ? 'eye' : 'car'} size={20} /></span>
        <div className="dv-drawer__title">
          <h2>Placa {f.plate}</h2>
          <p>{s.name} · {hms(f.at)}</p>
        </div>
        <IconButton icon="close" label="Fechar painel" shortcut="Esc" onClick={onClose} tipPlace="bottom" />
      </header>

      <div className="dv-drawer__body">
        <div className={`fc-hero pl-hero is-${f.kind}`}>
          <PlateShot r={f} night={s.ir} />
          <span className="pl-hero__crop"><Plate plate={f.plate} size="lg" /></span>
          <span className="fc-hero__det">Leitura {f.conf.toLocaleString('pt-BR')}%</span>
        </div>

        {f.kind === 'watchlist' && (
          <Alert type="warning" title={`Match com ${f.plate} · ${f.match!.score}%`}>
            Lista “{f.match!.list}”.
          </Alert>
        )}
        {f.kind === 'observacao' && (
          <Alert type="information" title="Veículo não cadastrado · em observação">
            Esta placa não está no cadastro de veículos. Cadastre o veículo para poder incluí-lo em uma watchlist.
          </Alert>
        )}

        <div className="fc-acts2">
          {f.kind === 'watchlist' ? (
            review ? (
              <span className={`fc-rev is-${review === 'procede' ? 'confirmado' : 'descartado'}`}><i />Revisado · {review === 'procede' ? 'procede' : 'descartado'}</span>
            ) : (
              <>
                <Button variant="primary" icon="check" onClick={() => { setReview('procede'); toast('Match revisado: procede'); }}>Procede</Button>
                <Button onClick={() => { setReview('descartado'); toast('Match revisado: descartado'); }}>Descartar</Button>
              </>
            )
          ) : f.registered ? (
            <Button icon="car" onClick={openVehicle}>Abrir veículo</Button>
          ) : (
            <Button icon="plus" onClick={() => navigate('/veiculos')}>Cadastrar veículo</Button>
          )}
          <Button icon="search" onClick={() => toast('Busca de passagens da placa · ainda não desenhada no protótipo')}>Buscar passagens</Button>
          <span className="dv-tools__sp" />
          <IconButton icon="more" label="Mais ações" onClick={(e) => setMore(more ? null : e.currentTarget)} tipPlace="bottom" />
        </div>

        <dl className="dv-info">
          <div className="dv-info__row"><dt>Tipo</dt><dd><Badge tone={f.kind === 'watchlist' ? 'danger' : f.kind === 'observacao' ? 'warning' : 'neutral'}>{KIND_LABEL[f.kind]}</Badge></dd></div>
          <div className="dv-info__row"><dt>Veículo</dt><dd>{look.brand ? <span className="pl-vline is-brand"><BrandMark brand={look.brand} /><span><b>{look.brand}</b> {look.model}</span></span> : <span className="fc-muted">Modelo não reconhecido</span>}</dd></div>
          <div className="dv-info__row"><dt>Tipo de veículo</dt><dd>{look.type}</dd></div>
          {look.color && <div className="dv-info__row"><dt>Cor</dt><dd><span className="pl-color"><i style={{ background: look.color.hex }} />{look.color.name}</span></dd></div>}
          {f.owner && <div className="dv-info__row"><dt>Responsável</dt><dd>{f.owner}</dd></div>}
          {f.match && <div className="dv-info__row"><dt>Motivo</dt><dd>{f.match.reason}</dd></div>}
          {f.dir && <div className="dv-info__row"><dt>Sentido</dt><dd>{DIR_LABEL[f.dir]}</dd></div>}
          <div className="dv-info__row"><dt>Câmera</dt><dd>{s.name}</dd></div>
          <div className="dv-info__row"><dt>Situação da câmera</dt><dd><span className={`dv-conn is-${s.status === 'online' ? 'online' : s.status === 'atencao' ? 'instavel' : 'offline'}`}><i />{STATUS_LABEL[s.status]}</span></dd></div>
          <div className="dv-info__row"><dt>Lida em</dt><dd>{new Date(f.at).toLocaleDateString('pt-BR')} · {hms(f.at)}</dd></div>
          <div className="dv-info__row"><dt>Track</dt><dd className="is-mono">#{f.track}</dd></div>
          <div className="dv-info__row"><dt>Placa</dt><dd><button type="button" className="dv-copyval is-mono" onClick={() => copy(f.plate, toast, 'Placa copiada')}><span>{f.plate}</span><Icon name="copy" size={14} /></button></dd></div>
        </dl>

        {same.length > 0 && (
          <section className="dv-sec">
            <div className="dv-sec__head"><h3>Outras passagens desta placa</h3><span className="fc-muted">{same.length}</span></div>
            <Strip list={same} onOpen={onOpen} />
          </section>
        )}
        {fromSrc.length > 0 && (
          <section className="dv-sec">
            <div className="dv-sec__head"><h3>Leituras recentes desta câmera</h3></div>
            <Strip list={fromSrc} onOpen={onOpen} />
          </section>
        )}
      </div>

      {more && (
        <Menu anchor={more} onClose={() => setMore(null)}>
          {f.kind === 'watchlist' && <NavItem role="menuitem" icon="eye" label="Abrir watchlist" onClick={() => { setMore(null); navigate('/listas-de-observacao'); }} />}
          {f.registered && f.kind === 'watchlist' && <NavItem role="menuitem" icon="car" label="Abrir veículo" onClick={() => { setMore(null); openVehicle(); }} />}
          <NavItem role="menuitem" icon="tv" label="Ver câmera no mural" onClick={() => { setMore(null); navigate('/mural-de-video'); toast(`Abra ${s.name} no mural`); }} />
          <NavItem role="menuitem" icon="download" label="Baixar recorte" onClick={() => { setMore(null); toast('Recorte salvo em Exportações'); }} />
        </Menu>
      )}
    </aside>
  );
}

function Strip({ list, onOpen }: { list: Read[]; onOpen: (id: string) => void }) {
  return (
    <div className="fc-strip pl-strip">
      {list.map((x) => (
        <button key={x.id} type="button" className={`fc-mini pl-mini is-${x.kind}`} onClick={() => onOpen(x.id)} aria-label={`Placa ${x.plate}, ${SRC[x.src].name}, ${hms(x.at)}`}>
          <PlateShot r={x} night={SRC[x.src].ir} />
          <span><b>{x.plate}</b>{hms(x.at).slice(0, 5)}</span>
        </button>
      ))}
    </div>
  );
}
