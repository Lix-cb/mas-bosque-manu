import type { CSSProperties, ReactNode } from 'react';

import { INCIDENTS, NAV, NOW, OFFLINE, PANEL, PLACES, PRIORITY_LABEL, STATUS_LABEL, TODAY_LONG, type Incident, type PlaceKind } from '../../shared/data';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { useViewport } from '../../shared/viewport';
import { FolioBadge, Line, MapSymbol } from './icons';
import { Attribution, calloutBox, incidentRects, IncidentMarks, MAP, Marginalia, PlaceSymbols, riskRects } from './map';
import { C, COND, NUM, SANS, T } from './tokens';

/** B1 · Admin dashboard. */
export function AdminB() {
  const { width } = useViewport();
  // The sheet keeps its margin column down to 960 px; below that the margin goes under it.
  const wide = width >= 960;
  const phone = width < 700;
  const offline = useOffline();
  const dataAt = offline ? OFFLINE.panel.dataAt : null;
  const pad = phone ? 14 : 24;
  const open = INCIDENTS.filter((i) => i.status !== 'cerrado');
  const first = open.find((i) => !i.assignee)!;
  const columnW = width >= 1360 ? 380 : width >= 1100 ? 340 : 280;

  const header = (
    <View style={{ padding: `${phone ? 14 : 18}px ${pad}px 12px`, gap: 12 }}>
      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'flex-start' : 'flex-end', gap: '6px 16px' }}>
        <Txt style={T.headline} role="heading">
          Panel general
        </Txt>
        <Txt style={{ ...T.caption, color: offline ? C.ochreText : C.ink3, fontWeight: offline ? 700 : 500, ...NUM, paddingBottom: 4 }}>
          {offline
            ? `Sin conexión con el servidor del parque desde las ${OFFLINE.panel.since} · se muestran los datos de las ${OFFLINE.panel.dataAt}`
            : `${TODAY_LONG} · ${NOW} · actualizado ${PANEL.updated} · servidor ${PANEL.kpis.dbMs} ms`}
        </Txt>
      </View>
      <Figures phone={phone} tight={width < 1100} dataAt={dataAt} />
    </View>
  );

  const sheet = (fill: boolean) => (
    <ParkMap
      theme={MAP}
      fit={{ points: [...open.map((i) => i.pos), ...PLACES.map((p) => p.pos)], margin: phone ? 44 : 80, minSpan: phone ? 4000 : 7500 }}
      height={fill ? undefined : phone ? 330 : 470}
      label="Hoja del bosque con los incidentes abiertos, marcados con su folio, y los puntos del parque"
      svgOverlay={(p) => {
        const marks = incidentRects(p, open);
        // The callout keeps clear of marks, risk zones and their labels.
        const box = phone ? null : calloutBox(p, first, [...marks, ...riskRects(p, PLACES)]);
        // Leader from the mark's edge to the nearest side of the box.
        const leaderX = box ? (box.x > box.ax ? box.x : box.x + box.w) : 0;
        const leaderY = box ? box.y + box.h / 2 : 0;
        return (
          <>
            <PlaceSymbols p={p} places={PLACES} size={18} labels={!phone} avoid={box ? [...marks, box] : marks} />
            <IncidentMarks p={p} incidents={open} />
            {box ? (
              <g>
                <line x1={box.ax} y1={box.ay} x2={leaderX} y2={leaderY} stroke={C.red} strokeWidth={1.4} />
                <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={C.white} stroke={C.red} strokeWidth={1.4} />
                <text x={box.x + 10} y={box.y + 19} fontFamily={COND} fontSize={15} fontWeight={700} fill={C.red}>
                  {first.folio} · sin asignar
                </text>
                <text x={box.x + 10} y={box.y + 37} fontFamily={COND} fontSize={12.5} fontWeight={600} fill={C.ink2}>
                  {first.title} · desde las {first.receivedAt}
                </text>
              </g>
            ) : null}
            <Marginalia p={p} inset={10} />
          </>
        );
      }}
      overlay={() => (
        <>
          {phone ? null : (
            <View style={{ position: 'absolute', left: 64, bottom: 54, background: C.white, border: `1px solid ${C.ink}`, padding: '6px 10px 5px', gap: 1 }}>
              <Txt style={{ ...T.caps, color: C.sepia }}>Bosque La Primavera</Txt>
              <Txt style={{ ...T.caption, color: dataAt ? C.ochreText : C.ink2, fontWeight: dataAt ? 700 : 500, ...NUM }}>
                {dataAt ? `Incidentes según los datos de las ${dataAt}` : `Incidentes abiertos a las ${NOW}`}
              </Txt>
              <Txt style={{ ...T.caption, color: C.ink2, ...NUM }}>
                Edición {PANEL.release.version} del 28 nov, {PANEL.release.publishedAt} · caminos OSM sin validar
              </Txt>
            </View>
          )}
          <Attribution inset={10} />
        </>
      )}
    />
  );

  const margins = (stacked: boolean) => (
    <>
      <Margin title={dataAt ? `Registro · datos de las ${dataAt}` : 'Registro'} tone={dataAt ? C.ochreText : undefined} style={{ width: '100%' }}>
        {open.map((incident, index) => (
          <RegisterEntry key={incident.folio} incident={incident} n={index + 1} offline={offline} />
        ))}
      </Margin>
      <Margin title="Simbología" style={{ width: stacked ? '100%' : '50%' }}>
        <Legend />
      </Margin>
      <Margin title="Equipos" style={{ width: stacked ? '100%' : '50%' }}>
        {PANEL.teams.map((team) => (
          <View key={team.name} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, padding: '5px 0' }}>
            <Txt style={{ ...T.body, fontWeight: 600, flex: 1 }}>{team.name}</Txt>
            <Txt style={{ ...T.caption, color: team.state === 'En línea' ? C.cyan : C.ink3, fontWeight: 600, ...NUM }}>
              {team.state} · {team.open}
            </Txt>
          </View>
        ))}
      </Margin>
      <Margin title="Edición del mapa" style={{ width: '100%' }}>
        <Txt style={{ ...T.body, ...NUM }}>
          Edición <b>{PANEL.release.version}</b>, publicada a las {PANEL.release.publishedAt} por {PANEL.release.by}.
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <Txt style={{ ...T.caption, color: C.ochreText, fontWeight: 600, flex: 1 }}>{PANEL.release.drafts} borrador sin publicar</Txt>
          <Press label="Revisar borrador" style={{ height: 40, padding: '0 14px', border: `1px solid ${C.ink}`, justifyContent: 'center' }} pressedStyle={{ background: C.sheet }}>
            <Txt style={{ ...T.data, fontWeight: 700 }}>Revisar borrador</Txt>
          </Press>
        </View>
      </Margin>
      <Txt style={{ ...T.caption, color: C.ink3, padding: '12px 20px 20px', width: '100%' }}>
        Prueba local: cifras del servidor del parque. No hay conexión con el 911 ni con otros servicios de emergencia.
      </Txt>
    </>
  );

  const root = { height: '100%', background: C.white, color: C.ink, fontFamily: SANS, ['--screen-focus' as string]: C.cyan };

  // Desktop: the sheet fills the window and its margin scrolls on its own, like a map viewer.
  if (wide) {
    return (
      <View style={root}>
        <TopBar width={width} />
        {header}
        <View style={{ flex: 1, flexDirection: 'row', borderTop: `1px solid ${C.ink}` }}>
          <View style={{ flex: 1, borderRight: `1px solid ${C.ink}` }}>{sheet(true)}</View>
          <Scroll style={{ flex: 'none', width: columnW }} label="Margen de la hoja">
            {margins(true)}
          </Scroll>
        </View>
      </View>
    );
  }

  return (
    <View style={root}>
      <TopBar width={width} />
      <Scroll label="Panel general">
        {header}
        <View style={{ borderTop: `1px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}` }}>{sheet(false)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{margins(phone)}</View>
      </Scroll>
    </View>
  );
}

function TopBar({ width }: { width: number }) {
  const tabs = width >= 1240;
  const phone = width < 700;
  return (
    <View role="banner" style={{ flexDirection: 'row', alignItems: 'stretch', height: 56, padding: `0 ${phone ? 8 : 20}px`, borderBottom: `1px solid ${C.ink}`, background: C.white, gap: phone ? 8 : 18 }}>
      {tabs ? null : (
        <Press label="Abrir las secciones" style={{ width: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Line name="menu" size={22} />
        </Press>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Txt style={{ ...T.caps, color: C.sepia, letterSpacing: '0.14em' }}>{phone ? 'MBM' : 'Más Bosque Manu'}</Txt>
        {phone ? null : <View style={{ width: 1, height: 20, background: C.ruleStrong }} />}
        {phone ? null : <Txt style={{ ...T.data, color: C.ink3 }}>{tabs ? 'Administración' : 'Panel general'}</Txt>}
      </View>
      {tabs ? (
        <View role="navigation" label="Secciones" style={{ flexDirection: 'row', alignItems: 'stretch', marginLeft: 8 }}>
          {NAV.map((label, index) => {
            const on = index === 0;
            return (
              <Press
                key={label}
                label={label}
                selected={on}
                style={{ justifyContent: 'center', padding: '0 11px', borderBottom: `3px solid ${on ? C.sepia : 'transparent'}`, paddingTop: 3 }}
                pressedStyle={{ background: C.sheet }}
              >
                <Txt style={{ ...T.data, fontWeight: on ? 700 : 600, color: on ? C.ink : C.ink2 }}>{label}</Txt>
              </Press>
            );
          })}
        </View>
      ) : null}
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: phone ? 6 : 12 }}>
        <Press label="Buscar folio, lugar o rescatista" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Line name="search" size={21} />
        </Press>
        <View label="Prueba local: datos del servidor del parque, sin conexión al 911" style={{ background: C.ochre, padding: '4px 8px 3px' }}>
          <Txt style={{ ...T.caps, color: C.ink, whiteSpace: 'nowrap' }}>Prueba local</Txt>
        </View>
        <View label={PANEL.user} style={{ width: 36, height: 36, border: `1px solid ${C.ink}`, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ ...T.data, fontWeight: 700 }}>{PANEL.initials}</Txt>
        </View>
      </View>
    </View>
  );
}

/** Figures in the sheet's margin: dense, ruled, no boxes. */
function Figures({ phone, tight, dataAt }: { phone: boolean; tight: boolean; dataAt: string | null }) {
  const { kpis } = PANEL;
  const items: { value: string; label: string; tone?: string }[] = [
    { value: String(kpis.open), label: 'abiertos' },
    { value: String(kpis.unassigned), label: `sin asignar desde ${kpis.unassignedSince}`, tone: C.red },
    { value: `${kpis.teamsOn}/${kpis.teamsTotal}`, label: 'equipos en turno' },
    { value: kpis.acceptMedian, label: 'aceptación, mediana hoy' },
  ];
  return (
    <View role="region" label={dataAt ? `Cifras de las ${dataAt}` : 'Cifras de hoy'} style={{ borderTop: `1px solid ${C.rule}` }}>
      {dataAt ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: '6px 0 0' }}>
          <Line name="clock" size={14} color={C.ochreText} />
          <Txt style={{ ...T.caption, color: C.ochreText, fontWeight: 700, ...NUM }}>Cifras de las {dataAt}, sin actualizar</Txt>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {items.map((item, i) => (
          <View
            key={item.label}
            style={{
              // On phones each figure stacks its number over its label, so a long label wraps under itself.
              flexDirection: phone ? 'column' : 'row',
              alignItems: phone ? 'flex-start' : 'baseline',
              gap: phone ? 0 : 6,
              padding: phone ? '8px 12px 8px 0' : tight ? '10px 14px 4px 0' : '10px 22px 4px 0',
              marginRight: phone ? 0 : tight ? 14 : 22,
              borderRight: phone || i === items.length - 1 ? undefined : `1px solid ${C.rule}`,
              width: phone ? '50%' : undefined,
            }}
          >
            <Txt style={{ ...T.headline, color: item.tone ?? C.ink, whiteSpace: 'nowrap', ...NUM }}>{item.value}</Txt>
            <Txt style={{ ...T.caption, color: item.tone ?? C.ink2, fontWeight: item.tone ? 600 : 500 }}>{item.label}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

function Margin({ title, tone, style, children }: { title: string; tone?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <View role="region" label={title} style={{ padding: '14px 20px 16px', borderBottom: `1px solid ${C.rule}`, ...style }}>
      <Txt style={{ ...T.caps, color: tone ?? C.ink3, marginBottom: 8, ...NUM }} role="heading">
        {title}
      </Txt>
      {children}
    </View>
  );
}

function RegisterEntry({ incident, n, offline }: { incident: Incident; n: number; offline: boolean }) {
  const open = !incident.assignee;
  return (
    <View style={{ flexDirection: 'row', gap: 8, padding: '8px 0', borderTop: n === 1 ? undefined : `1px solid ${C.rule}` }}>
      <FolioBadge folio={incident.folio} priority={incident.priority} open={open} />
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Txt style={{ ...T.data, fontWeight: 700, flex: 1 }}>
            {incident.folio} <span style={{ fontWeight: 600, color: incident.priority === 'alta' ? C.red : C.ink3 }}>· {PRIORITY_LABEL[incident.priority]}</span>
          </Txt>
          <Txt style={{ ...T.data, fontWeight: 600, color: C.ink2 }}>{incident.receivedAt}</Txt>
        </View>
        <Txt style={{ ...T.caption, color: C.ink, fontWeight: 600 }}>
          {incident.title} · {incident.reference}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Txt style={{ ...T.caption, flexGrow: 1, flexShrink: 1, flexBasis: 140, color: open ? C.red : C.ink3, fontWeight: open ? 700 : 500 }}>
            {STATUS_LABEL[incident.status]} · {open ? 'sin asignar' : incident.assignee!.name}
          </Txt>
          {open ? (
            <Press
              label={offline ? `Asignar equipo a ${incident.folio}: no disponible sin conexión` : `Asignar equipo a ${incident.folio}`}
              disabled={offline}
              style={{
                height: 36,
                padding: '0 12px',
                justifyContent: 'center',
                background: offline ? C.white : C.red,
                border: `1px solid ${offline ? C.ruleStrong : C.red}`,
              }}
              pressedStyle={{ background: C.redPressed }}
            >
              <Txt style={{ ...T.data, fontWeight: 700, color: offline ? C.ink3 : C.white }}>{offline ? 'Asignar al reconectar' : 'Asignar equipo'}</Txt>
            </Press>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Legend() {
  const kinds: { kind: PlaceKind; label: string }[] = [
    { kind: 'kit', label: 'Kit médico' },
    { kind: 'auxilio', label: 'Punto de auxilio' },
    { kind: 'riesgo', label: 'Zona de riesgo (área)' },
    { kind: 'acceso', label: 'Acceso' },
    { kind: 'mirador', label: 'Mirador' },
    { kind: 'senal', label: 'Señal de sendero' },
  ];
  return (
    <View style={{ gap: 6 }}>
      {kinds.map((k) => (
        <View key={k.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MapSymbol kind={k.kind} size={20} />
          <Txt style={{ ...T.caption, color: C.ink2 }}>{k.label}</Txt>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
          <path d="M1 10h18" stroke={C.ink} strokeWidth="1.1" strokeDasharray="4 2.5" />
        </svg>
        <Txt style={{ ...T.caption, color: C.ink2 }}>Vereda OSM sin validar</Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <FolioBadge folio="MBM-0253" priority="alta" open />
        <Txt style={{ ...T.caption, color: C.ink2 }}>Incidente con su folio; tamaño según prioridad, aro si nadie lo atiende</Txt>
      </View>
    </View>
  );
}
