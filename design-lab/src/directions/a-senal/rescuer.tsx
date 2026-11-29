import type { ReactNode } from 'react';

import { accuracy, formatDistance, INCIDENTS, OFFLINE, PLACES, PRIORITY_LABEL, RESCUER, rescuerDistance, STATUS_LABEL, type Incident } from '../../shared/data';
import { GestureArea, StatusBar } from '../../shared/device';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { phoneStep, useViewport } from '../../shared/viewport';
import { Glyph, PRIORITY_SIGN, Sign, statusSign, type GlyphName } from './icons';
import { C, FONT, NUM, RADIUS, T } from './tokens';

const placeKind = (reference: string) => PLACES.find((p) => p.name === reference)?.kind ?? 'senal';

/** A2 · Rescuer alert inbox. */
export function RescuerA() {
  const { width } = useViewport();
  const offline = useOffline();
  const step = phoneStep(width);
  const pad = step === 'xs' ? 14 : step === 'lg' ? 22 : 18;
  const open = INCIDENTS.filter((i) => i.status !== 'cerrado');
  const unassigned = open.filter((i) => !i.assignee);
  const rest = open.filter((i) => i.assignee);
  const mine = open.filter((i) => i.assignee?.me).length;

  return (
    <View style={{ height: '100%', background: C.white, color: C.ink, fontFamily: FONT, ['--screen-focus' as string]: C.yellow }}>
      <StatusBar background={C.ink} tone="light" />
      <View style={{ background: C.ink, padding: `10px ${pad}px 14px`, gap: 10 }} role="banner">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt style={{ ...T.headline, color: C.white }} role="heading">
              Alertas
            </Txt>
            <Txt style={{ ...T.caption, color: C.onInk, marginTop: 2 }}>
              {RESCUER.team} · {RESCUER.availability}
            </Txt>
          </View>
          <View style={{ background: C.yellow, borderRadius: RADIUS, padding: '4px 8px 2px', marginTop: 4 }}>
            <Txt style={{ ...T.caption, fontWeight: 800, color: C.ink }}>PRUEBA LOCAL</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Sign kind={offline ? 'offline' : 'confirmed'} size={16} />
          <Txt style={{ ...T.caption, color: offline ? C.yellow : C.onInk, ...NUM }}>
            {offline
              ? `Sin conexión con el servidor · última consulta ${OFFLINE.rescuer.lastSync}`
              : `Servidor del parque · consultado ${RESCUER.syncAgo} (${RESCUER.lastSync})`}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }} role="group" label="Resumen de la bandeja; cada cifra filtra la lista">
          <CountField value={unassigned.length} label="sin asignar" background={C.red} ink={C.white} />
          <CountField value={open.length} label="activas" background={C.white} ink={C.ink} />
          <CountField value={mine} label="tuyas" background={C.blue} ink={C.white} />
        </View>
      </View>

      <Scroll label="Bandeja de alertas">
        <View style={{ flexDirection: 'row', gap: 8, padding: `14px ${pad}px 12px` }} role="group" label="Filtros">
          <Chip label="Activas" selected />
          <Chip label="Todas" />
          <Chip label="Cerradas" />
        </View>

        {offline ? (
          <View style={{ margin: `0 ${pad}px 12px`, gap: 10 }} role="status">
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Sign kind="pending" size={24} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={T.label}>Lista de las {OFFLINE.rescuer.lastSync.slice(0, 5)}, sin confirmar</Txt>
                <Txt style={{ ...T.caption, color: C.ink2 }}>Puede haber alertas nuevas. 1 cambio tuyo espera al servidor: {OFFLINE.rescuer.pending}.</Txt>
              </View>
            </View>
            <Press
              label="Ver cambios pendientes"
              style={{ height: 48, borderRadius: RADIUS, border: `1.5px solid ${C.ink}`, alignItems: 'center', justifyContent: 'center' }}
              pressedStyle={{ background: C.plate }}
            >
              <Txt style={{ ...T.body, fontWeight: 700 }}>Ver cambios pendientes</Txt>
            </Press>
          </View>
        ) : (
          <Press
            label="Mapa actualizado a las 10:12: nueva zona de riesgo. Ver en el mapa"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, padding: `6px ${pad}px`, borderTop: `1px solid ${C.line}` }}
            pressedStyle={{ background: C.plate }}
          >
            <Sign kind="riesgo" size={22} />
            <Txt style={{ ...T.caption, flex: 1, color: C.ink }}>
              <b style={{ fontWeight: 800 }}>Mapa actualizado 10:12</b> · nueva zona de riesgo
            </Txt>
            <Txt style={{ ...T.caption, fontWeight: 800, textDecoration: 'underline', textUnderlineOffset: 3 }}>Ver</Txt>
          </Press>
        )}

        <View role="list">
          {unassigned.map((incident) => (
            <UnassignedRow key={incident.folio} incident={incident} pad={pad} />
          ))}
          {rest.map((incident) => (
            <Row key={incident.folio} incident={incident} pad={pad} />
          ))}
        </View>
        <Txt style={{ ...T.caption, color: C.ink3, padding: `14px ${pad}px 20px` }}>
          Lista confirmada por el servidor a las {offline ? OFFLINE.rescuer.lastSync : RESCUER.lastSync}. Las cerradas incluyen los últimos tres días.
        </Txt>
      </Scroll>

      <NavBar active="alerts" badge={unassigned.length} />
      <GestureArea background={C.white} tone="dark" />
    </View>
  );
}

function Chip({ label, count, selected, alert }: { label: string; count?: number; selected?: boolean; alert?: boolean }) {
  return (
    <Press
      selected={selected}
      label={count !== undefined ? `${label}: ${count}` : label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 48,
        padding: count !== undefined ? '0 6px 0 12px' : '0 12px',
        borderRadius: RADIUS,
        background: selected ? C.ink : C.white,
        border: `1px solid ${selected ? C.ink : C.lineStrong}`,
        color: selected ? C.white : C.ink,
      }}
    >
      <Txt style={T.label}>{label}</Txt>
      {count !== undefined ? (
        <View
          style={{
            minWidth: 24,
            height: 24,
            borderRadius: 3,
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 6px',
            background: alert ? C.red : selected ? C.white : C.plate,
          }}
        >
          <Txt style={{ ...T.label, ...NUM, color: alert ? C.white : C.ink, lineHeight: '24px' }}>{count}</Txt>
        </View>
      ) : null}
    </Press>
  );
}

/** Fixed columns: priority sign · folio, summary and place · age and status. */
function Columns({
  pad,
  sign,
  main,
  side,
  background,
  borderColor,
}: {
  pad: number;
  sign: ReactNode;
  main: ReactNode;
  side: ReactNode;
  background: string;
  borderColor: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: `12px ${pad}px`, background, borderBottom: `1px solid ${borderColor}` }}>
      <View style={{ width: 32, alignItems: 'center', paddingTop: 2 }}>{sign}</View>
      <View style={{ flex: 1, gap: 3 }}>{main}</View>
      <View style={{ width: 84, alignItems: 'flex-end', gap: 2 }}>{side}</View>
    </View>
  );
}

function UnassignedRow({ incident, pad }: { incident: Incident; pad: number }) {
  return (
    <View role="listitem">
      <Columns
        pad={pad}
        background={C.red}
        borderColor={C.redPressed}
        sign={<Sign kind="alta" size={30} title="Prioridad alta" />}
        main={
          <>
            <Txt style={{ ...T.label, color: C.white, ...NUM }}>
              {incident.folio} · {PRIORITY_LABEL[incident.priority]} · {incident.category}
            </Txt>
            <Txt style={{ ...T.body, color: C.white, fontWeight: 700 }}>{incident.title}</Txt>
            <Txt style={{ ...T.caption, color: C.onRed }}>
              {incident.reference} · a {formatDistance(rescuerDistance(incident))} · GPS {accuracy(incident.accuracyM)}
            </Txt>
          </>
        }
        side={
          <>
            <Txt style={{ ...T.title, color: C.white, ...NUM }}>{incident.ageMin} min</Txt>
            <Txt style={{ ...T.caption, color: C.white, fontWeight: 800 }}>SIN ASIGNAR</Txt>
          </>
        }
      />
      <View style={{ background: C.red, padding: `0 ${pad}px 14px ${pad + 44}px`, borderBottom: `1px solid ${C.line}` }}>
        <Press
          label={`Ver ${incident.folio} y aceptarlo`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            height: 48,
            borderRadius: RADIUS,
            background: C.white,
            color: C.red,
          }}
          pressedStyle={{ background: C.onRed }}
        >
          <Txt style={{ ...T.body, fontWeight: 800, color: C.red }}>Ver y aceptar</Txt>
          <Glyph name="arrow" size={18} color={C.red} />
        </Press>
      </View>
    </View>
  );
}

function Row({ incident, pad }: { incident: Incident; pad: number }) {
  const owner = incident.assignee?.me ? 'Asignado a ti' : incident.assignee?.team;
  return (
    <Press label={`${incident.folio}, ${incident.title}. ${STATUS_LABEL[incident.status]}. ${owner}`} pressedStyle={{ background: C.plate }}>
      <Columns
        pad={pad}
        background="transparent"
        borderColor={C.line}
        sign={<Sign kind={PRIORITY_SIGN[incident.priority]} size={incident.priority === 'alta' ? 30 : incident.priority === 'media' ? 27 : 24} title={`Prioridad ${incident.priority}`} />}
        main={
          <>
            <Txt style={{ ...T.label, ...NUM }}>
              {incident.folio} · {PRIORITY_LABEL[incident.priority]} · <span style={{ color: C.ink3, fontWeight: 600 }}>{incident.category}</span>
            </Txt>
            <Txt style={T.body}>{incident.title}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sign kind={placeKind(incident.reference)} size={14} />
              <Txt style={{ ...T.caption, color: C.ink2, flex: 1 }}>
                {incident.reference} · {formatDistance(rescuerDistance(incident))}
              </Txt>
            </View>
            <Txt style={{ ...T.caption, color: incident.assignee?.me ? C.blue : C.ink3, fontWeight: incident.assignee?.me ? 800 : 600 }}>{owner}</Txt>
          </>
        }
        side={
          <>
            <Txt style={{ ...T.title, ...NUM }}>{incident.ageMin} min</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Sign kind={statusSign(incident.status, true)} size={12} />
              <Txt style={{ ...T.caption, fontWeight: 700 }}>{STATUS_LABEL[incident.status]}</Txt>
            </View>
          </>
        }
      />
    </Press>
  );
}

const NAV: { id: string; label: string; icon: GlyphName }[] = [
  { id: 'alerts', label: 'Alertas', icon: 'bell' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'cases', label: 'Casos', icon: 'clipboard' },
  { id: 'profile', label: 'Perfil', icon: 'profile' },
];

function NavBar({ active, badge }: { active: string; badge: number }) {
  return (
    <View role="navigation" label="Secciones" style={{ flexDirection: 'row', height: 72, background: C.white, borderTop: `1px solid ${C.line}` }}>
      {NAV.map((item) => {
        const on = item.id === active;
        return (
          <Press key={item.id} label={item.label} selected={on} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <View style={{ width: 56, height: 32, borderRadius: RADIUS, background: on ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Glyph name={item.icon} size={22} color={on ? C.white : C.ink2} />
              {item.id === 'alerts' && badge > 0 ? (
                <View
                  style={{
                    position: 'absolute',
                    top: -3,
                    right: 6,
                    minWidth: 20,
                    height: 20,
                    borderRadius: 3,
                    background: C.red,
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: `2px solid ${C.white}`,
                  }}
                >
                  <Txt style={{ ...T.caption, fontWeight: 800, color: C.white }}>{badge}</Txt>
                </View>
              ) : null}
            </View>
            <Txt style={{ ...T.caption, fontWeight: on ? 800 : 600, color: on ? C.ink : C.ink2 }}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

/** A count as a sign field in the app bar; tapping it filters the list. */
function CountField({ value, label, background, ink }: { value: number; label: string; background: string; ink: string }) {
  return (
    <Press
      label={`${value} ${label}. Filtrar la lista`}
      style={{ flex: 1, minHeight: 56, padding: '6px 10px', borderRadius: RADIUS, background, justifyContent: 'center' }}
      pressedStyle={{ opacity: 0.88 }}
    >
      <Txt style={{ ...T.headline, color: ink, ...NUM }}>{value}</Txt>
      <Txt style={{ ...T.caption, color: ink, fontWeight: 700 }}>{label}</Txt>
    </Press>
  );
}
