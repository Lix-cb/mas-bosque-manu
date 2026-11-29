import { accuracy, formatDistance, INCIDENTS, OFFLINE, PRIORITY_LABEL, RESCUER, rescuerDistance, STATUS_LABEL, type Incident } from '../../shared/data';
import { GestureArea, StatusBar } from '../../shared/device';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { phoneStep, useViewport } from '../../shared/viewport';
import { Cut, CutPress } from './cut';
import { Facet, type FacetName } from './icons';
import { C, FONT, NUM, SHARP_NUM, T } from './tokens';

/** C2 · Rescuer alert inbox. */
export function RescuerC() {
  const { width } = useViewport();
  const offline = useOffline();
  const step = phoneStep(width);
  const pad = step === 'xs' ? 14 : step === 'lg' ? 22 : 18;
  const open = INCIDENTS.filter((i) => i.status !== 'cerrado');
  // Every alert nobody has taken lives in the slab: the first in full, the others listed.
  const waiting = open.filter((i) => !i.assignee);
  const first = waiting[0];
  const rest = open.filter((i) => i.assignee);

  return (
    <View style={{ height: '100%', background: C.jal, color: C.ink, fontFamily: FONT, ['--screen-focus' as string]: C.thermal }}>
      <StatusBar background={C.jal} tone="dark" />
      <View role="banner" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: `10px ${pad}px 12px` }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={T.headline} role="heading">
            Alertas
          </Txt>
          <Txt style={{ ...T.caption, color: offline ? C.sulfurText : C.ink3, fontWeight: offline ? 600 : 500, ...NUM }}>
            {offline
              ? `Sin conexión con el servidor · última consulta ${OFFLINE.rescuer.lastSync}`
              : `${RESCUER.team} · ${RESCUER.availability} · servidor consultado ${RESCUER.syncAgo}`}
          </Txt>
        </View>
        <View style={{ padding: '4px 9px', marginTop: 6, background: C.sulfur }}>
          <Txt style={{ ...T.caption, fontWeight: 600, color: C.obsidian, whiteSpace: 'nowrap' }}>Prueba local</Txt>
        </View>
      </View>

      <Scroll label="Bandeja de alertas">
        {first ? (
          <Cut fill={C.obsidian} cut={16} style={{ margin: `2px ${pad}px 0`, padding: '18px 18px 18px', gap: 12 }} label={`Alertas sin asignar: ${waiting.length}`} role="region">
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: '4px 10px' }}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                <polygon points="8,1 15,8 8,15 1,8" fill={C.lava} />
              </svg>
              <Txt style={{ ...T.label, color: C.sulfur, flex: 1, minWidth: 150, ...NUM }}>
                Sin asignar · hace {first.ageMin}&nbsp;min{offline ? ` · dato de las ${OFFLINE.rescuer.lastSync}` : ''}
              </Txt>
              <Txt style={{ ...T.caption, color: C.onObsidian2 }}>Prioridad {PRIORITY_LABEL[first.priority].toLocaleLowerCase('es-MX')}</Txt>
            </View>
            <View style={{ gap: 2 }}>
              <Txt style={{ ...T.display, color: C.onObsidian, ...SHARP_NUM }}>{first.folio}</Txt>
              <Txt style={{ ...T.title, color: C.onObsidian }}>{first.title}</Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '6px 16px' }}>
              <Fact icon="senal" text={first.reference} />
              <Fact icon="pin" text={`a ${formatDistance(rescuerDistance(first))} de ti`} />
              <Fact icon="crosshair" text={`GPS ${accuracy(first.accuracyM)}`} />
            </View>
            <CutPress label={`Ver ${first.folio} y aceptarlo`} fill={C.lava} pressedFill={C.lavaPressed} cut={10} style={{ height: 52, gap: 10, marginTop: 4 }}>
              <Txt style={{ ...T.body, fontWeight: 600, color: '#FFFFFF' }}>Ver y aceptar</Txt>
              <Facet name="arrow" size={18} color="#FFFFFF" />
            </CutPress>
            {waiting.slice(1).map((incident) => (
              <Press
                key={incident.folio}
                label={`También sin asignar: ${incident.folio}, ${incident.title}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderTop: `1px solid ${C.obsidianLine}`, paddingTop: 8 }}
              >
                <Txt style={{ ...T.label, color: C.onObsidian, flex: 1, ...NUM }}>
                  {incident.folio} · {incident.title}
                </Txt>
                <Txt style={{ ...T.caption, color: C.sulfur }}>hace {incident.ageMin}&nbsp;min</Txt>
                <Facet name="chevron" size={14} color={C.onObsidian2} />
              </Press>
            ))}
          </Cut>
        ) : null}

        <View role="tablist" style={{ flexDirection: 'row', margin: `18px ${pad}px 0`, borderBottom: `1px solid ${C.jalLine}` }}>
          {[
            { label: `Activas ${open.length}`, on: true },
            { label: 'Todas', on: false },
            { label: 'Cerradas', on: false },
          ].map((tab) => (
            <Press key={tab.label} selected={tab.on} label={tab.label} style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Txt style={{ ...T.label, color: tab.on ? C.ink : C.ink3, ...NUM }}>{tab.label}</Txt>
              {tab.on ? <View style={{ position: 'absolute', left: '22%', right: '22%', bottom: -1, height: 3, background: C.obsidian }} /> : null}
            </Press>
          ))}
        </View>

        {offline ? (
          <View role="status" style={{ gap: 10, padding: `12px ${pad}px 14px`, borderBottom: `1px solid ${C.jalLine}` }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ width: 10, height: 10, background: C.sulfur, transform: 'rotate(45deg)', margin: '4px 4px 0', border: `1px solid ${C.sulfurText}` }} />
              <Txt style={{ ...T.caption, flex: 1, color: C.ink2 }}>
                <b style={{ fontWeight: 600, color: C.ink }}>Lista de las {OFFLINE.rescuer.lastSync}, sin confirmar.</b> Puede haber alertas nuevas. Cambio tuyo
                esperando al servidor: {OFFLINE.rescuer.pending}.
              </Txt>
            </View>
            <Press label="Ver cambios pendientes" style={{ height: 48, alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.obsidian}` }} pressedStyle={{ background: C.jalDeep }}>
              <Txt style={{ ...T.body, fontWeight: 600 }}>Ver cambios pendientes</Txt>
            </Press>
          </View>
        ) : (
          <Press
            label="Mapa actualizado a las 10:12: zona de riesgo nueva. Ver en el mapa"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, padding: `8px ${pad}px`, borderBottom: `1px solid ${C.jalLine}` }}
          >
            <View style={{ width: 9, height: 9, background: C.sulfur, transform: 'rotate(45deg)', margin: '0 4px' }} />
            <Txt style={{ ...T.caption, flex: 1, color: C.ink2 }}>
              <b style={{ fontWeight: 600, color: C.ink }}>Mapa actualizado a las 10:12</b> · zona de riesgo nueva
            </Txt>
            <Txt style={{ ...T.label, textDecoration: 'underline', textUnderlineOffset: 3 }}>Ver</Txt>
          </Press>
        )}

        <View role="list">
          {rest.map((incident) => (
            <Row key={incident.folio} incident={incident} pad={pad} />
          ))}
        </View>
        <Txt style={{ ...T.caption, color: C.ink3, padding: `14px ${pad}px 22px` }}>
          Lista confirmada por el servidor a las {offline ? OFFLINE.rescuer.lastSync : RESCUER.lastSync}.
        </Txt>
      </Scroll>

      <NavBar active="alerts" />
      <GestureArea background={C.jalLight} tone="dark" />
    </View>
  );
}

function Fact({ icon, text }: { icon: FacetName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Facet name={icon} size={15} color={C.thermalBright} />
      <Txt style={{ ...T.caption, color: C.onObsidian2, ...NUM }}>{text}</Txt>
    </View>
  );
}

function Row({ incident, pad }: { incident: Incident; pad: number }) {
  const owner = incident.assignee ? (incident.assignee.me ? 'Asignado a ti' : incident.assignee.team) : 'Sin asignar';
  return (
    <Press
      label={`${incident.folio}, ${incident.title}. ${STATUS_LABEL[incident.status]}. ${owner}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: `14px ${pad}px`, borderBottom: `1px solid ${C.jalLine}` }}
      pressedStyle={{ background: C.jalDeep }}
    >
      <View style={{ width: 58, alignItems: 'flex-start' }}>
        <Txt style={{ ...T.headline, ...SHARP_NUM }}>{incident.ageMin}</Txt>
        <Txt style={{ ...T.caption, color: C.ink3 }}>min</Txt>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={{ ...T.caption, color: incident.priority === 'alta' ? C.lavaText : C.ink3, fontWeight: 600, ...NUM }}>
          {incident.folio} · {PRIORITY_LABEL[incident.priority]}
        </Txt>
        <Txt style={{ ...T.body, fontWeight: 600 }}>{incident.title}</Txt>
        <Txt style={{ ...T.caption, color: C.ink3 }}>
          {incident.reference} · {formatDistance(rescuerDistance(incident))}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2, maxWidth: 104 }}>
        <Txt style={{ ...T.label, color: incident.assignee?.me ? C.thermal : C.ink }}>{STATUS_LABEL[incident.status]}</Txt>
        <Txt style={{ ...T.caption, color: !incident.assignee ? C.lavaText : incident.assignee.me ? C.thermal : C.ink3, fontWeight: incident.assignee ? 500 : 600, textAlign: 'right' }}>{owner}</Txt>
      </View>
    </Press>
  );
}

const NAV: { id: string; label: string; icon: FacetName }[] = [
  { id: 'alerts', label: 'Alertas', icon: 'bell' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'cases', label: 'Casos', icon: 'clipboard' },
  { id: 'profile', label: 'Perfil', icon: 'profile' },
];

function NavBar({ active }: { active: string }) {
  return (
    <View role="navigation" label="Secciones" style={{ flexDirection: 'row', height: 72, background: C.jalLight }}>
      {NAV.map((item) => {
        const on = item.id === active;
        return (
          <Press key={item.id} label={item.label} selected={on} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <View style={{ width: 58, height: 32, alignItems: 'center', justifyContent: 'center', background: on ? C.jalDeep : 'transparent' }}>
              <Facet name={item.icon} size={22} color={on ? C.ink : C.ink3} weight={on ? 2.2 : 1.8} />
              {item.id === 'alerts' ? (
                <svg width="12" height="12" viewBox="0 0 12 12" style={{ position: 'absolute', top: 2, right: 13 }} aria-hidden>
                  <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" fill={C.lava} stroke={C.jalLight} strokeWidth="1.5" />
                </svg>
              ) : null}
            </View>
            <Txt style={{ ...T.caption, fontWeight: on ? 600 : 500, color: on ? C.ink : C.ink3 }}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}
