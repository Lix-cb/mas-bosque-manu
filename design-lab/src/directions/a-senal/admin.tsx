import type { CSSProperties, ReactNode } from 'react';

import { CYCLE, INCIDENTS, NAV, NOW, OFFLINE, PANEL, PLACES, PRIORITY_LABEL, STATUS_LABEL, TODAY_LONG, accuracy, type Incident } from '../../shared/data';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { useViewport } from '../../shared/viewport';
import { Glyph, PRIORITY_SIGN, Sign, statusSign, type GlyphName, type SignKind } from './icons';
import { Attribution, IncidentSigns, MAP, PlaceSigns } from './map';
import { C, FONT, NUM, RADIUS, T } from './tokens';

const NAV_ICON: GlyphName[] = ['home', 'bell', 'team', 'map', 'doc', 'chart', 'gear'];
const SELECTED = 'MBM-0253';
const GAP = 20;
const REGISTER_FLEX = 1.2;

/** A1 · Admin dashboard. */
export function AdminA() {
  const { width } = useViewport();
  const rail: 'full' | 'icons' | 'none' = width >= 1200 ? 'full' : width >= 900 ? 'icons' : 'none';
  const phone = width < 700;
  const offline = useOffline();
  const pad = phone ? 16 : 24;
  const open = INCIDENTS.filter((i) => i.status !== 'cerrado');
  const alert = open.find((i) => !i.assignee)!;
  const selected = INCIDENTS.find((i) => i.folio === SELECTED)!;
  const dataAt = offline ? OFFLINE.panel.dataAt : null;

  // From 1200 px the map and the register share a row; below that the register comes first.
  const side = width >= 1200;
  const content = width - (rail === 'full' ? 236 : rail === 'icons' ? 76 : 0) - pad * 2;
  const registerWidth = side ? ((content - GAP) * REGISTER_FLEX) / (1 + REGISTER_FLEX) : content;
  const stepWidth = (registerWidth - 32) / CYCLE.length;

  const map = (
    <Panel title="Mapa operativo" style={{ flex: 1 }} aside={<Txt style={{ ...T.caption, color: C.ink3 }}>Caminos OSM sin validar</Txt>}>
      {/* Beside the register the map fills the column, so both columns end together. */}
      <View style={side ? { flex: 1, minHeight: 440 } : undefined}>
        <ParkMap
          theme={MAP}
          fit={{ points: [...open.map((i) => i.pos), ...PLACES.map((p) => p.pos)], margin: 44, minSpan: 8500 }}
          height={side ? undefined : phone ? 280 : 380}
          label="Mapa con los incidentes abiertos y los puntos del parque"
          svgOverlay={(p) => (
            <>
              <PlaceSigns p={p} places={PLACES} size={18} avoid={open} />
              <IncidentSigns p={p} incidents={open} selected={SELECTED} />
            </>
          )}
          overlay={() => <Attribution />}
        />
      </View>
      <Legend />
    </Panel>
  );

  const register = (
    <Panel
      title="Incidentes abiertos"
      aside={
        <Txt style={{ ...T.caption, color: dataAt ? C.ink : C.ink3, fontWeight: dataAt ? 800 : 600, ...NUM }}>
          {dataAt ? `Datos de las ${dataAt}` : 'Por prioridad'}
        </Txt>
      }
    >
      {phone ? <RegisterList incidents={open} /> : <RegisterTable incidents={open} compact={side} />}
      <View role="region" label={`Ciclo de respuesta de ${selected.folio}`} style={{ borderTop: `1px solid ${C.line}` }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 12px', padding: '14px 16px 2px' }}>
          <Txt style={{ ...T.body, fontWeight: 800, ...NUM }} role="heading">
            Ciclo de respuesta · {selected.folio}
          </Txt>
          <Txt style={{ ...T.caption, color: C.ink3 }}>{selected.title}</Txt>
        </View>
        <Cycle incident={selected} vertical={phone} small={stepWidth < 84} />
      </View>
    </Panel>
  );

  const teams = (
    <Panel title="Equipos" style={{ flex: side ? undefined : 1 }}>
      {PANEL.teams.map((team) => (
        <View key={team.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: '10px 16px', borderTop: `1px solid ${C.line}` }}>
          <Sign kind={team.state === 'En línea' ? 'confirmed' : 'pending'} size={18} />
          <Txt style={{ ...T.label, flex: 1 }}>{team.name}</Txt>
          <Txt style={{ ...T.caption, color: C.ink3, ...NUM }}>
            {team.state} · {team.open} abiertos
          </Txt>
        </View>
      ))}
    </Panel>
  );

  const release = (
    <Panel title="Mapa publicado" style={{ flex: 1 }}>
      <View style={{ padding: '4px 16px 16px', gap: '10px 24px', flexDirection: side ? 'row' : 'column', alignItems: side ? 'center' : 'stretch' }}>
        <Txt style={{ ...T.body, ...NUM, flex: side ? 1 : undefined }}>
          Versión <b>{PANEL.release.version}</b> · publicada a las {PANEL.release.publishedAt} por {PANEL.release.by}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Sign kind="pending" size={18} />
          <Txt style={{ ...T.caption, color: C.ink2, flex: side ? undefined : 1 }}>{PANEL.release.drafts} borrador sin publicar en Mapas y puntos</Txt>
          <Button label="Revisar borrador" kind="secondary" />
        </View>
      </View>
    </Panel>
  );

  return (
    <View style={{ height: '100%', flexDirection: 'row', background: C.plate, color: C.ink, fontFamily: FONT, ['--screen-focus' as string]: C.blue }}>
      {rail !== 'none' ? <Rail compact={rail === 'icons'} /> : null}
      <View style={{ flex: 1 }}>
        <TopBar width={width} withMenu={rail === 'none'} testChip={rail !== 'full'} />
        <Scroll label="Panel general">
          <View style={{ padding: pad, gap: phone ? 16 : GAP }}>
            <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'flex-start' : 'flex-end', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Txt style={T.headline} role="heading">
                  Panel general
                </Txt>
                <Txt style={{ ...T.caption, color: C.ink3, marginTop: 2 }}>
                  {TODAY_LONG} · {NOW}
                </Txt>
              </View>
              {offline ? null : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Sign kind="confirmed" size={18} />
                  <Txt style={{ ...T.caption, color: C.ink2, ...NUM }}>
                    Servidor del parque · base de datos {PANEL.kpis.dbMs} ms · actualizado {PANEL.updated}
                  </Txt>
                </View>
              )}
            </View>

            {offline ? <StaleField phone={phone} /> : null}
            <AlertField incident={alert} phone={phone} dataAt={dataAt} />
            <Kpis phone={phone} twoUp={width < 900} dataAt={dataAt} />

            {side ? (
              <>
                <View style={{ flexDirection: 'row', gap: GAP, alignItems: 'stretch' }}>
                  {map}
                  <View style={{ flex: REGISTER_FLEX, gap: GAP }}>
                    {register}
                    {teams}
                  </View>
                </View>
                {release}
              </>
            ) : (
              <>
                {register}
                {map}
                <View style={{ flexDirection: phone ? 'column' : 'row', gap: GAP }}>
                  {teams}
                  {release}
                </View>
              </>
            )}

            <Txt style={{ ...T.caption, color: C.ink3 }}>
              Prueba local: las cifras provienen del servidor del parque. No hay conexión con el 911 ni con otros servicios de emergencia.
            </Txt>
          </View>
        </Scroll>
      </View>
    </View>
  );
}

function Rail({ compact }: { compact: boolean }) {
  return (
    <View role="navigation" label="Navegación principal" style={{ width: compact ? 76 : 236, background: C.ink, padding: compact ? '16px 10px' : '18px 14px', gap: 4 }}>
      <View style={{ padding: compact ? '0 0 18px' : '2px 6px 22px', alignItems: compact ? 'center' : 'flex-start', gap: 6 }}>
        <View style={{ background: C.white, borderRadius: RADIUS, padding: compact ? '6px 7px 4px' : '6px 10px 4px' }}>
          <Txt style={{ ...T.label, letterSpacing: '0.04em' }}>{compact ? 'MBM' : 'MÁS BOSQUE MANU'}</Txt>
        </View>
        {compact ? null : <Txt style={{ ...T.caption, color: C.onInk }}>Administración del parque</Txt>}
      </View>
      {NAV.map((label, index) => {
        const on = index === 0;
        return (
          <Press
            key={label}
            label={label}
            selected={on}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: compact ? 'center' : 'flex-start',
              gap: 12,
              height: 44,
              padding: compact ? 0 : '0 12px',
              borderRadius: RADIUS,
              background: on ? C.white : 'transparent',
              color: on ? C.ink : C.onInk,
            }}
            pressedStyle={{ background: on ? C.white : '#2A2C30' }}
          >
            <Glyph name={NAV_ICON[index]} size={20} color={on ? C.ink : C.onInk} />
            {compact ? null : <Txt style={{ ...T.label, fontWeight: on ? 800 : 600 }}>{label}</Txt>}
          </Press>
        );
      })}
      {compact ? null : (
        // With the icon rail the top bar carries the «Prueba local» chip instead.
        <>
          <View style={{ flex: 1 }} />
          <View style={{ background: C.yellow, borderRadius: RADIUS, padding: '10px 12px', gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sign kind="caution" size={16} />
              <Txt style={{ ...T.label, fontWeight: 800 }}>Prueba local</Txt>
            </View>
            <Txt style={T.caption}>Datos del servidor del parque, sin conexión al 911</Txt>
          </View>
        </>
      )}
    </View>
  );
}

function TopBar({ width, withMenu, testChip }: { width: number; withMenu: boolean; testChip: boolean }) {
  const phone = width < 700;
  const searchField = width >= 900;
  return (
    <View
      role="banner"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: phone ? 8 : 12,
        height: 60,
        padding: `0 ${phone ? 8 : 24}px`,
        background: C.white,
        borderBottom: `1px solid ${C.line}`,
      }}
    >
      {withMenu ? <IconButton icon="menu" label="Abrir el menú" /> : null}
      {withMenu && !phone ? (
        <View style={{ background: C.ink, borderRadius: RADIUS, padding: '5px 8px 3px' }}>
          <Txt style={{ ...T.caption, fontWeight: 800, color: C.white, letterSpacing: '0.04em' }}>MBM</Txt>
        </View>
      ) : null}
      {searchField ? (
        <View
          style={{
            flex: 1,
            maxWidth: 440,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            height: 40,
            padding: '0 12px',
            border: `1px solid ${C.lineStrong}`,
            borderRadius: RADIUS,
            background: C.white,
          }}
        >
          <Glyph name="search" size={18} color={C.ink3} />
          <Txt style={{ ...T.body, color: C.ink3 }}>Buscar folio, lugar o rescatista</Txt>
        </View>
      ) : null}
      <View style={{ flex: 1 }} />
      {searchField ? null : <IconButton icon="search" label="Buscar folio, lugar o rescatista" />}
      {testChip ? (
        <View
          label="Prueba local: datos del servidor del parque, sin conexión al 911"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, padding: '0 10px 0 8px', borderRadius: RADIUS, background: C.yellow }}
        >
          <Sign kind="caution" size={16} />
          <Txt style={{ ...T.caption, fontWeight: 800, whiteSpace: 'nowrap' }}>Prueba local</Txt>
        </View>
      ) : null}
      <View style={{ position: 'relative' }}>
        <IconButton icon="bell" label="Alertas: 1 sin asignar" />
        <View
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            width: 18,
            height: 18,
            borderRadius: 3,
            background: C.red,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Txt style={{ ...T.caption, fontWeight: 800, color: C.white }}>1</Txt>
        </View>
      </View>
      {width < 360 ? null : (
        <View style={{ width: 36, height: 36, borderRadius: RADIUS, background: C.ink, alignItems: 'center', justifyContent: 'center' }} label={PANEL.user}>
          <Txt style={{ ...T.label, color: C.white }}>{PANEL.initials}</Txt>
        </View>
      )}
    </View>
  );
}

function IconButton({ icon, label }: { icon: GlyphName; label: string }) {
  return (
    <Press label={label} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS }} pressedStyle={{ background: C.plate }}>
      <Glyph name={icon} size={22} color={C.ink} />
    </Press>
  );
}

function Button({ label, kind, disabled = false, a11y }: { label: string; kind: 'primary' | 'secondary' | 'onRed'; disabled?: boolean; a11y?: string }) {
  const styles = {
    primary: { background: C.ink, color: C.white, border: `1px solid ${C.ink}` },
    secondary: { background: C.white, color: C.ink, border: `1px solid ${C.ink}` },
    // Disabled on red: a faint container and dimmed label, like Material's disabled state.
    onRed: disabled
      ? { background: 'rgba(255,255,255,0.14)', color: 'rgba(255,233,236,0.72)', border: '1px solid transparent' }
      : { background: C.white, color: C.red, border: `1px solid ${C.white}` },
  }[kind];
  return (
    <Press
      label={a11y ?? label}
      disabled={disabled}
      style={{ ...styles, height: 40, padding: '0 16px', borderRadius: RADIUS, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}
      pressedStyle={{ opacity: 0.85 }}
    >
      <Txt style={{ ...T.label, color: styles.color, whiteSpace: 'nowrap' }}>{label}</Txt>
    </Press>
  );
}

/** Without the park server the whole page is a snapshot; this says so before anything else. */
function StaleField({ phone }: { phone: boolean }) {
  return (
    <View
      role="status"
      style={{
        flexDirection: phone ? 'column' : 'row',
        alignItems: phone ? 'stretch' : 'center',
        gap: 12,
        padding: phone ? 14 : '12px 16px',
        background: C.yellow,
        borderRadius: RADIUS,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        <Glyph name="server" size={28} color={C.ink} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={{ ...T.body, fontWeight: 800, ...NUM }}>Sin conexión con el servidor del parque desde las {OFFLINE.panel.since}</Txt>
          <Txt style={{ ...T.label, fontWeight: 600, ...NUM }}>
            Se muestran los datos de las {OFFLINE.panel.dataAt}. Las cifras, el mapa y la lista no cambian hasta que vuelva la conexión.
          </Txt>
        </View>
      </View>
      <Button label="Reintentar" kind="secondary" />
    </View>
  );
}

function AlertField({ incident, phone, dataAt }: { incident: Incident; phone: boolean; dataAt: string | null }) {
  return (
    <View
      role="status"
      style={{
        flexDirection: phone ? 'column' : 'row',
        alignItems: phone ? 'stretch' : 'center',
        gap: phone ? 12 : 16,
        padding: phone ? 14 : '14px 16px',
        background: C.red,
        borderRadius: RADIUS,
        color: C.white,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
        <Sign kind="sos" size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={{ ...T.title, color: C.white, ...NUM }}>
            {incident.folio} sin asignar desde las {incident.receivedAt}
          </Txt>
          <Txt style={{ ...T.label, fontWeight: 600, color: C.onRed }}>
            {incident.title} · {incident.reference} · prioridad alta · GPS {accuracy(incident.accuracyM)}
          </Txt>
          {dataAt ? (
            <Txt style={{ ...T.label, fontWeight: 800, color: C.white, ...NUM }}>Dato de las {dataAt}. Para asignar hace falta conexión.</Txt>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          label="Asignar equipo"
          kind="onRed"
          disabled={Boolean(dataAt)}
          a11y={dataAt ? 'Asignar equipo: no disponible sin conexión con el servidor' : undefined}
        />
      </View>
    </View>
  );
}

/** Key figures as one ruled strip, not a row of cards. */
function Kpis({ phone, twoUp, dataAt }: { phone: boolean; twoUp: boolean; dataAt: string | null }) {
  const { kpis } = PANEL;
  const max = Math.max(...PANEL.openByHour.map((h) => h.open), 1);
  const cols = twoUp ? 2 : 4;
  const hours = PANEL.openByHour;
  const items: { glyph: GlyphName; value: string; label: string; detail: string; chart?: boolean }[] = [
    { glyph: 'bell', value: String(kpis.open), label: 'incidentes abiertos', detail: 'el primero a las 09:32', chart: true },
    { glyph: 'doc', value: String(kpis.last24h), label: 'incidentes en las últimas 24 h', detail: `${kpis.open} abiertos · ${kpis.last24h - kpis.open} cerrados` },
    { glyph: 'team', value: `${kpis.teamsOn} de ${kpis.teamsTotal}`, label: 'equipos en turno', detail: 'Alfa y Bravo en línea' },
    { glyph: 'clock', value: kpis.acceptMedian, label: 'aceptación, mediana de hoy', detail: '3 incidentes aceptados' },
  ];
  return (
    <View role="region" label={dataAt ? `Cifras de las ${dataAt}` : 'Cifras de hoy'} style={{ background: C.white, border: `1px solid ${C.line}`, borderRadius: RADIUS }}>
      {dataAt ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: '8px 16px', borderBottom: `1px solid ${C.line}`, background: C.yellowTint }}>
          <Sign kind="pending" size={16} />
          <Txt style={{ ...T.caption, fontWeight: 800, ...NUM }}>Cifras de las {dataAt}, sin actualizar</Txt>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {items.map((item, i) => (
          <View
            key={item.label}
            style={{
              width: `${100 / cols}%`,
              padding: phone ? 12 : '14px 16px',
              gap: 3,
              borderLeft: i % cols === 0 ? undefined : `1px solid ${C.line}`,
              borderTop: i >= cols ? `1px solid ${C.line}` : undefined,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 26, height: 26, borderRadius: 3, background: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Glyph name={item.glyph} size={17} color={C.white} />
              </View>
              <Txt style={{ ...T.headline, whiteSpace: 'nowrap', ...NUM }}>{item.value}</Txt>
            </View>
            <Txt style={{ ...T.caption, color: C.ink2 }}>{item.label}</Txt>
            <Txt style={{ ...T.caption, color: C.ink3, ...NUM }}>{item.detail}</Txt>
            {item.chart ? (
              <View style={{ marginTop: 6, gap: 2 }} label={`Incidentes abiertos al cierre de cada hora, de las ${hours[0].hour} a las ${hours[hours.length - 1].hour} h`}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 18 }}>
                  {hours.map((h) => (
                    <View key={h.hour} style={{ flex: 1, height: Math.max(2, (h.open / max) * 18), background: h.open ? C.ink : C.line, borderRadius: 1 }} />
                  ))}
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt style={{ ...T.caption, color: C.ink3, ...NUM }}>{hours[0].hour} h</Txt>
                  <Txt style={{ ...T.caption, color: C.ink3, ...NUM }}>{hours[hours.length - 1].hour} h</Txt>
                </View>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

function Panel({ title, aside, style, children }: { title: string; aside?: ReactNode; style?: CSSProperties; children: ReactNode }) {
  return (
    <View role="region" label={title} style={{ background: C.white, border: `1px solid ${C.line}`, borderRadius: RADIUS, overflow: 'hidden', ...style }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '14px 16px 12px' }}>
        <Txt style={T.title} role="heading">
          {title}
        </Txt>
        {aside}
      </View>
      {children}
    </View>
  );
}

function Legend() {
  const items: { kind: SignKind; label: string }[] = [
    { kind: 'alta', label: 'Prioridad alta' },
    { kind: 'media', label: 'Media' },
    { kind: 'baja', label: 'Baja' },
    { kind: 'kit', label: 'Kit médico' },
    { kind: 'auxilio', label: 'Auxilio' },
    { kind: 'riesgo', label: 'Zona de riesgo' },
    { kind: 'acceso', label: 'Acceso' },
    { kind: 'senal', label: 'Señal' },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '8px 16px', padding: '12px 16px 14px', borderTop: `1px solid ${C.line}` }}>
      {items.map((item) => (
        <View key={item.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sign kind={item.kind} size={16} />
          <Txt style={{ ...T.caption, color: C.ink2 }}>{item.label}</Txt>
        </View>
      ))}
    </View>
  );
}

function RegisterTable({ incidents, compact }: { incidents: Incident[]; compact: boolean }) {
  const head = { ...T.caption, color: C.ink3, fontWeight: 700, textAlign: 'left' as const, padding: '8px 10px', borderBottom: `1px solid ${C.lineStrong}` };
  const cell = { ...T.label, fontWeight: 600, color: C.ink, padding: '10px', borderBottom: `1px solid ${C.line}`, verticalAlign: 'middle' as const };
  const second = { ...T.caption, display: 'block', color: C.ink3 };
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: FONT, ...NUM }}>
      <thead>
        <tr>
          <th style={{ ...head, paddingLeft: 16, width: 34 }} aria-label="Prioridad" />
          <th style={head}>Folio</th>
          <th style={head}>Incidente</th>
          {compact ? null : <th style={head}>Lugar</th>}
          <th style={head}>Estado</th>
          <th style={{ ...head, textAlign: 'right', paddingRight: 16 }}>Recibido</th>
        </tr>
      </thead>
      <tbody>
        {incidents.map((i) => {
          const on = i.folio === SELECTED;
          const priority = PRIORITY_LABEL[i.priority];
          return (
            <tr key={i.folio} style={{ background: on ? C.redTint : undefined }} aria-selected={on}>
              <td style={{ ...cell, paddingLeft: 16 }}>
                <Sign kind={PRIORITY_SIGN[i.priority]} size={20} title={`Prioridad ${priority.toLowerCase()}`} />
              </td>
              <td style={{ ...cell, fontWeight: 800, whiteSpace: 'nowrap' }}>{i.folio}</td>
              <td style={cell}>
                <span style={{ display: 'block', fontWeight: 700 }}>{i.title}</span>
                <span style={second}>{compact ? `${priority} · ${i.reference}` : `Prioridad ${priority.toLowerCase()}`}</span>
              </td>
              {compact ? null : <td style={{ ...cell, color: C.ink2 }}>{i.reference}</td>}
              <td style={cell}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Sign kind={statusSign(i.status, Boolean(i.assignee))} size={14} />
                  <span>
                    <span style={{ display: 'block', fontWeight: 700 }}>{STATUS_LABEL[i.status]}</span>
                    <span style={{ ...second, color: i.assignee ? C.ink3 : C.red, fontWeight: i.assignee ? 600 : 800, whiteSpace: 'nowrap' }}>
                      {i.assignee ? i.assignee.name : 'Sin asignar'}
                    </span>
                  </span>
                </span>
              </td>
              <td style={{ ...cell, textAlign: 'right', paddingRight: 16, fontWeight: 700, whiteSpace: 'nowrap' }}>{i.receivedAt}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function RegisterList({ incidents }: { incidents: Incident[] }) {
  return (
    <View role="list">
      {incidents.map((i) => (
        <View
          key={i.folio}
          role="listitem"
          style={{ flexDirection: 'row', gap: 12, padding: '12px 16px', borderTop: `1px solid ${C.line}`, background: i.folio === SELECTED ? C.redTint : 'transparent' }}
        >
          <Sign kind={PRIORITY_SIGN[i.priority]} size={22} title={`Prioridad ${PRIORITY_LABEL[i.priority].toLowerCase()}`} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={{ ...T.label, ...NUM }}>
              {i.folio} · {i.title}
            </Txt>
            <Txt style={{ ...T.caption, color: C.ink2 }}>
              {PRIORITY_LABEL[i.priority]} · {i.reference}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sign kind={statusSign(i.status, Boolean(i.assignee))} size={14} />
              <Txt style={{ ...T.caption, color: i.assignee ? C.ink3 : C.red, fontWeight: i.assignee ? 600 : 800 }}>
                {STATUS_LABEL[i.status]} · {i.assignee ? i.assignee.name : 'sin asignar'}
              </Txt>
            </View>
          </View>
          <Txt style={{ ...T.label, ...NUM }}>{i.receivedAt}</Txt>
        </View>
      ))}
    </View>
  );
}

/**
 * Response cycle on one baseline with equal steps. Reached steps are ink; the current one
 * is yellow; the next is only outlined, because the server has not confirmed it.
 */
function Cycle({ incident, vertical, small }: { incident: Incident; vertical: boolean; small: boolean }) {
  const reached = CYCLE.filter((s) => incident.steps[s]);
  const currentIndex = reached.length - 1;
  const nextIndex = reached.length;
  const stepLabel = small && !vertical ? { ...T.caption, fontWeight: 700 } : T.label;
  return (
    <View style={{ padding: vertical ? '8px 16px 12px' : '10px 16px 18px' }}>
      <View style={{ flexDirection: vertical ? 'column' : 'row' }}>
        {CYCLE.map((status, index) => {
          const done = Boolean(incident.steps[status]);
          const current = index === currentIndex;
          const next = index === nextIndex;
          const last = index === CYCLE.length - 1;
          return (
            <View key={status} style={{ flex: vertical ? undefined : 1, flexDirection: vertical ? 'row' : 'column', gap: vertical ? 12 : 8, minHeight: vertical ? 48 : undefined }}>
              <View style={{ flexDirection: vertical ? 'column' : 'row', alignItems: 'center' }}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 3,
                    background: current ? C.yellow : done ? C.ink : C.white,
                    border: next ? `2px dashed ${C.ink}` : `2px solid ${done ? C.ink : C.lineStrong}`,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {done ? <Glyph name="check" size={14} color={current ? C.ink : C.white} /> : null}
                </View>
                {last ? null : <View style={{ flex: 1, ...(vertical ? { width: 2, minHeight: 20 } : { height: 2 }), background: done && !current ? C.ink : C.lineStrong }} />}
              </View>
              <View style={{ paddingRight: 4, paddingBottom: vertical ? 8 : 0 }}>
                <Txt style={{ ...stepLabel, color: done || next ? C.ink : C.ink3, fontWeight: current ? 800 : stepLabel.fontWeight }}>{STATUS_LABEL[status]}</Txt>
                <Txt style={{ ...T.caption, color: next ? C.ink : C.ink3, fontWeight: next ? 800 : 600, ...NUM }}>
                  {done ? incident.steps[status] : next ? (small && !vertical ? 'Siguiente' : 'Esperando a un rescatista') : '—'}
                </Txt>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
