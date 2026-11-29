import { useEffect, useState, type ReactNode } from 'react';

import { PROPOSALS } from '../directions';
import { SCREEN_LABEL, SCREEN_PLATFORM, type Proposal, type ScreenId } from '../directions/types';
import { SCENARIO_LABEL, ScenarioProvider, type Scenario } from '../shared/scenario';
import { Frame, PANELS, PHONES, Scaled, outerSize, type Device } from './frames';

const SCREENS: ScreenId[] = ['admin', 'rescuer', 'visitor'];
const SLUG: Record<ScreenId, string> = { admin: 'administrador', rescuer: 'rescatista', visitor: 'visitante' };
const fromSlug = (slug: string | undefined): ScreenId =>
  (Object.keys(SLUG) as ScreenId[]).find((key) => SLUG[key] === slug) ?? 'visitor';
const proposalById = (id: string | undefined): Proposal => PROPOSALS.find((p) => p.id === id) ?? PROPOSALS[0];

type Route =
  | { view: 'matriz' }
  | { view: 'propuesta'; id: Proposal['id'] }
  | { view: 'comparar'; screen: ScreenId }
  | { view: 'pantalla'; id: Proposal['id']; screen: ScreenId };

function parse(hash: string): Route {
  const [view, a, b] = hash.replace(/^#\/?/, '').split('/');
  if (view === 'propuesta') return { view, id: proposalById(a).id };
  if (view === 'comparar') return { view, screen: fromSlug(a) };
  if (view === 'pantalla') return { view, id: proposalById(a).id, screen: fromSlug(b) };
  return { view: 'matriz' };
}

function href(route: Route): string {
  if (route.view === 'propuesta') return `#/propuesta/${route.id}`;
  if (route.view === 'comparar') return `#/comparar/${SLUG[route.screen]}`;
  if (route.view === 'pantalla') return `#/pantalla/${route.id}/${SLUG[route.screen]}`;
  return '#/matriz';
}

const go = (route: Route) => {
  window.location.hash = href(route);
  window.scrollTo({ top: 0 });
};

function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** Width available to the page, without the vertical scrollbar. */
function useWindowWidth(): number {
  const read = () => document.documentElement.clientWidth || window.innerWidth;
  const [width, setWidth] = useState(read);
  useEffect(() => {
    const onResize = () => setWidth(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

/** ?telefono=320&panel=1024 in the address wins over the last choice saved in this browser. */
function stored(key: string, param: string, fallback: number, allowed: Device[]): number {
  const fromUrl = Number(new URLSearchParams(window.location.search).get(param));
  if (allowed.some((d) => d.w === fromUrl)) return fromUrl;
  const value = Number(window.localStorage.getItem(key));
  return allowed.some((d) => d.w === value) ? value : fallback;
}

export function App() {
  const route = useRoute();
  const windowWidth = useWindowWidth();
  const [phoneW, setPhoneW] = useState(() => stored('lab.phone', 'telefono', 390, PHONES));
  const [panelW, setPanelW] = useState(() => stored('lab.panel', 'panel', 1440, PANELS));
  const [scenario, setScenario] = useState<Scenario>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('estado');
    const value = fromUrl ?? window.localStorage.getItem('lab.estado');
    return value === 'sin-conexion' ? 'sin-conexion' : 'normal';
  });

  useEffect(() => window.localStorage.setItem('lab.phone', String(phoneW)), [phoneW]);
  useEffect(() => window.localStorage.setItem('lab.panel', String(panelW)), [panelW]);
  useEffect(() => window.localStorage.setItem('lab.estado', scenario), [scenario]);

  const phone = PHONES.find((d) => d.w === phoneW) ?? PHONES[2];
  const panel = PANELS.find((d) => d.w === panelW) ?? PANELS[0];
  const deviceFor = (screen: ScreenId) => (screen === 'admin' ? panel : phone);
  const available = Math.max(windowWidth - 56, 640);

  // ?captura=1 shows only the device frame at 100 %, for clean screenshots of one screen.
  // &alto=2400 makes the frame taller, to capture a whole scrolling page in one image.
  const params = new URLSearchParams(window.location.search);
  if (route.view === 'pantalla' && params.has('captura')) {
    const base = deviceFor(route.screen);
    const tall = Number(params.get('alto'));
    const device = tall > base.h ? { ...base, h: tall } : base;
    return (
      <ScenarioProvider value={scenario}>
        <div style={{ padding: 24, display: 'inline-block' }}>
          <Screen proposal={proposalById(route.id)} screen={route.screen} device={device} />
        </div>
      </ScenarioProvider>
    );
  }

  let content: ReactNode;
  if (route.view === 'propuesta') {
    content = <ProposalView proposal={proposalById(route.id)} deviceFor={deviceFor} available={available} />;
  } else if (route.view === 'comparar') {
    content = <CompareView screen={route.screen} deviceFor={deviceFor} available={available} />;
  } else if (route.view === 'pantalla') {
    content = <SingleView proposal={proposalById(route.id)} screen={route.screen} deviceFor={deviceFor} available={available} />;
  } else {
    content = <MatrixView deviceFor={deviceFor} available={available} />;
  }

  return (
    <>
      <header className="lab-header">
        <div className="lab-title">
          <strong>Más Bosque Manu · Laboratorio visual</strong>
          <span>Tres propuestas de identidad. Solo diseño: datos de muestra, sin conexión con el servidor.</span>
        </div>
        <nav className="lab-seg" aria-label="Vista">
          <SegButton active={route.view === 'matriz'} onClick={() => go({ view: 'matriz' })}>
            Matriz
          </SegButton>
          <SegButton
            active={route.view === 'propuesta'}
            onClick={() => go({ view: 'propuesta', id: route.view === 'pantalla' || route.view === 'propuesta' ? route.id : 'a' })}
          >
            Propuesta
          </SegButton>
          <SegButton
            active={route.view === 'comparar'}
            onClick={() => go({ view: 'comparar', screen: route.view === 'pantalla' || route.view === 'comparar' ? route.screen : 'visitor' })}
          >
            Comparar app
          </SegButton>
          <SegButton
            active={route.view === 'pantalla'}
            onClick={() =>
              go({
                view: 'pantalla',
                id: route.view === 'propuesta' || route.view === 'pantalla' ? route.id : 'a',
                screen: route.view === 'comparar' || route.view === 'pantalla' ? route.screen : 'visitor',
              })
            }
          >
            Pantalla
          </SegButton>
        </nav>
        <div className="lab-control">
          <span id="phone-label">Teléfono</span>
          <div className="lab-seg" role="group" aria-labelledby="phone-label">
            {PHONES.map((d) => (
              <SegButton key={d.w} active={d.w === phoneW} onClick={() => setPhoneW(d.w)} label={`${d.w} por ${d.h}`}>
                {d.label}
              </SegButton>
            ))}
          </div>
        </div>
        <div className="lab-control">
          <span id="panel-label">Panel</span>
          <div className="lab-seg" role="group" aria-labelledby="panel-label">
            {PANELS.map((d) => (
              <SegButton key={d.w} active={d.w === panelW} onClick={() => setPanelW(d.w)} label={`${d.w} por ${d.h}`}>
                {d.label}
              </SegButton>
            ))}
          </div>
        </div>
        <div className="lab-control">
          <span id="state-label">Estado</span>
          <div className="lab-seg" role="group" aria-labelledby="state-label">
            {(['normal', 'sin-conexion'] as Scenario[]).map((value) => (
              <SegButton key={value} active={value === scenario} onClick={() => setScenario(value)}>
                {SCENARIO_LABEL[value]}
              </SegButton>
            ))}
          </div>
        </div>
      </header>
      <main className="lab-body">
        <ScenarioProvider value={scenario}>{content}</ScenarioProvider>
      </main>
    </>
  );
}

function SegButton({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button type="button" aria-pressed={active} aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

function Screen({ proposal, screen, device }: { proposal: Proposal; screen: ScreenId; device: Device }) {
  const Component = proposal.screens[screen];
  return (
    <Frame screen={screen} device={device}>
      <Component />
    </Frame>
  );
}

/** Frames of one row share a height; the scale makes the row fit the window. */
function rowScale(screens: ScreenId[], deviceFor: (s: ScreenId) => Device, width: number, gap: number, maxH: number) {
  const ratio = screens.reduce((sum, s) => {
    const o = outerSize(s, deviceFor(s));
    return sum + o.w / o.h;
  }, 0);
  const h = Math.min(maxH, (width - gap * (screens.length - 1)) / ratio);
  return (s: ScreenId) => h / outerSize(s, deviceFor(s)).h;
}

function MatrixView({ deviceFor, available }: { deviceFor: (s: ScreenId) => Device; available: number }) {
  const labelW = available > 1200 ? 220 : 170;
  const scaleFor = rowScale(SCREENS, deviceFor, available - labelW - 24, 24, 520);
  return (
    <div className="lab-matrix" style={{ ['--label-w' as string]: `${labelW}px` }}>
      <div className="lab-colheads" aria-hidden>
        {SCREENS.map((s) => (
          <span key={s} style={{ width: outerSize(s, deviceFor(s)).w * scaleFor(s) }}>
            <strong style={{ color: 'var(--lab-ink)' }}>{SCREEN_LABEL[s]}</strong> · {SCREEN_PLATFORM[s]}
          </span>
        ))}
      </div>
      {PROPOSALS.map((proposal) => (
        <section key={proposal.id} className="lab-row" aria-label={`Propuesta ${proposal.letter}: ${proposal.name}`}>
          <div className="lab-ident">
            <span className="lab-letter">{proposal.letter}</span>
            <h2>{proposal.name}</h2>
            <p>{proposal.tagline}</p>
            <div className="lab-swatches" aria-hidden>
              {proposal.palette.slice(0, 7).map((s) => (
                <span key={s.hex + s.name} style={{ background: s.hex }} />
              ))}
            </div>
            <button type="button" className="lab-linkbutton" onClick={() => go({ view: 'propuesta', id: proposal.id })}>
              Ver sistema
            </button>
          </div>
          {SCREENS.map((s, index) => {
            const device = deviceFor(s);
            const o = outerSize(s, device);
            return (
              <button
                key={s}
                type="button"
                className="lab-cell"
                onClick={() => go({ view: 'pantalla', id: proposal.id, screen: s })}
                aria-label={`Abrir ${proposal.letter}${index + 1}, ${SCREEN_LABEL[s]}`}
              >
                <span className="lab-cell-caption">
                  <strong>
                    {proposal.letter}
                    {index + 1}
                  </strong>
                  {SCREEN_LABEL[s]} · {device.w}
                </span>
                <Scaled w={o.w} h={o.h} scale={scaleFor(s)}>
                  <Screen proposal={proposal} screen={s} device={device} />
                </Scaled>
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function ProposalTabs({ current, onPick }: { current: Proposal['id']; onPick: (id: Proposal['id']) => void }) {
  return (
    <div className="lab-seg" role="group" aria-label="Propuesta">
      {PROPOSALS.map((p) => (
        <SegButton key={p.id} active={p.id === current} onClick={() => onPick(p.id)}>
          {p.letter} · {p.name}
        </SegButton>
      ))}
    </div>
  );
}

function ProposalView({ proposal, deviceFor, available }: { proposal: Proposal; deviceFor: (s: ScreenId) => Device; available: number }) {
  const scaleFor = rowScale(SCREENS, deviceFor, available, 28, 760);
  const { Icons } = proposal;
  return (
    <>
      <div className="lab-toolbar">
        <ProposalTabs current={proposal.id} onPick={(id) => go({ view: 'propuesta', id })} />
      </div>
      <article className="lab-sheet">
        <div>
          <h2>
            {proposal.letter} · {proposal.name}
          </h2>
          <p>{proposal.concept}</p>
          <dl>
            {proposal.decisions.map((d) => (
              <div key={d.title}>
                <dt>{d.title}</dt>
                <dd>{d.body}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3>Color</h3>
          <div className="lab-palette">
            {proposal.palette.map((s) => (
              <div key={s.hex + s.name} className="lab-chip">
                <i style={{ background: s.hex }} />
                <span>
                  <b>{s.name}</b>
                  <code>{s.hex}</code>
                  <br />
                  {s.role}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3>Tipografía</h3>
          <div className="lab-specimen">
            <div style={proposal.type.style}>{proposal.type.specimen}</div>
            <p className="lab-note" style={{ margin: '8px 0 0' }}>
              {proposal.type.family} · {proposal.type.detail}
            </p>
          </div>
          <h3>Iconografía</h3>
          <div className="lab-icons">
            <Icons />
          </div>
        </div>
      </article>
      <div className="lab-stage">
        {SCREENS.map((s, index) => {
          const device = deviceFor(s);
          const o = outerSize(s, device);
          return (
            <button key={s} type="button" className="lab-cell" onClick={() => go({ view: 'pantalla', id: proposal.id, screen: s })}>
              <span className="lab-cell-caption">
                <strong>
                  {proposal.letter}
                  {index + 1}
                </strong>
                {SCREEN_LABEL[s]} · {SCREEN_PLATFORM[s]} · {device.w}
              </span>
              <Scaled w={o.w} h={o.h} scale={scaleFor(s)}>
                <Screen proposal={proposal} screen={s} device={device} />
              </Scaled>
            </button>
          );
        })}
      </div>
    </>
  );
}

function CompareView({ screen, deviceFor, available }: { screen: ScreenId; deviceFor: (s: ScreenId) => Device; available: number }) {
  const device = deviceFor(screen);
  const o = outerSize(screen, device);
  const perRow = screen === 'admin' && available < 1500 ? 1 : 3;
  const scale = Math.min(screen === 'admin' ? 1 : 1.1, (available - 28 * (perRow - 1)) / perRow / o.w, screen === 'admin' ? 1 : 900 / o.h);
  return (
    <>
      <div className="lab-toolbar">
        <div className="lab-seg" role="group" aria-label="Aplicación">
          {SCREENS.map((s) => (
            <SegButton key={s} active={s === screen} onClick={() => go({ view: 'comparar', screen: s })}>
              {SCREEN_LABEL[s]}
            </SegButton>
          ))}
        </div>
        <span className="lab-note">
          La misma pantalla en las tres propuestas · {SCREEN_PLATFORM[screen]} · {device.w} × {device.h}
        </span>
      </div>
      <div className="lab-stage">
        {PROPOSALS.map((proposal) => (
          <button
            key={proposal.id}
            type="button"
            className="lab-cell"
            onClick={() => go({ view: 'pantalla', id: proposal.id, screen })}
          >
            <span className="lab-cell-caption">
              <strong>
                {proposal.letter}
                {SCREENS.indexOf(screen) + 1}
              </strong>
              {proposal.name}
            </span>
            <Scaled w={o.w} h={o.h} scale={scale}>
              <Screen proposal={proposal} screen={screen} device={device} />
            </Scaled>
          </button>
        ))}
      </div>
    </>
  );
}

const ZOOMS = [
  { id: 'fit', label: 'Ajustar' },
  { id: '1', label: '100 %' },
  { id: '1.5', label: '150 %' },
  { id: '2', label: '200 %' },
] as const;

function SingleView({
  proposal,
  screen,
  deviceFor,
  available,
}: {
  proposal: Proposal;
  screen: ScreenId;
  deviceFor: (s: ScreenId) => Device;
  available: number;
}) {
  const preset = deviceFor(screen);
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]['id']>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('zoom');
    return ZOOMS.find((z) => z.id === fromUrl)?.id ?? 'fit';
  });
  const [free, setFree] = useState<number | null>(null);
  const [lastKey, setLastKey] = useState(`${screen}-${preset.w}`);
  if (lastKey !== `${screen}-${preset.w}`) {
    setLastKey(`${screen}-${preset.w}`);
    setFree(null);
  }

  const width = free ?? preset.w;
  const device: Device =
    screen === 'admin' ? { ...preset, w: width } : { w: width, h: Math.round(width * (preset.h / preset.w)), label: String(width) };
  const o = outerSize(screen, device);
  const fit = Math.min(1, available / o.w, (window.innerHeight - 190) / o.h);
  const scale = zoom === 'fit' ? fit : Number(zoom);
  const range = screen === 'admin' ? { min: 360, max: 1600 } : { min: 300, max: 480 };

  return (
    <>
      <div className="lab-toolbar">
        <ProposalTabs current={proposal.id} onPick={(id) => go({ view: 'pantalla', id, screen })} />
        <div className="lab-seg" role="group" aria-label="Aplicación">
          {SCREENS.map((s) => (
            <SegButton key={s} active={s === screen} onClick={() => go({ view: 'pantalla', id: proposal.id, screen: s })}>
              {SCREEN_LABEL[s]}
            </SegButton>
          ))}
        </div>
        <div className="lab-seg" role="group" aria-label="Zoom">
          {ZOOMS.map((z) => (
            <SegButton key={z.id} active={z.id === zoom} onClick={() => setZoom(z.id)}>
              {z.label}
            </SegButton>
          ))}
        </div>
        <label className="lab-control">
          Ancho libre
          <input
            type="range"
            min={range.min}
            max={range.max}
            step={2}
            value={width}
            onChange={(event) => setFree(Number(event.target.value))}
            aria-valuetext={`${width} px`}
          />
          <span style={{ fontVariantNumeric: 'tabular-nums', minWidth: 74 }}>
            {width} × {device.h}
          </span>
        </label>
      </div>
      <div className="lab-single lab-scroll">
        <Scaled w={o.w} h={o.h} scale={scale}>
          <Screen proposal={proposal} screen={screen} device={device} />
        </Scaled>
      </div>
    </>
  );
}
