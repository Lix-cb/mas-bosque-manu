import {
  accuracy,
  bearing,
  compass,
  formatDistance,
  formatLat,
  formatLon,
  INCIDENTS,
  OFFLINE,
  PLACES,
  PRIORITY_LABEL,
  RESCUER,
  rescuerDistance,
  STATUS_LABEL,
  VISITOR,
  type Incident,
} from '../../shared/data';
import { GestureArea, StatusBar } from '../../shared/device';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { phoneStep, useViewport } from '../../shared/viewport';
import { FolioBadge, Line, type LineName } from './icons';
import { Attribution, incidentRects, IncidentMarks, MAP, Marginalia, PlaceSymbols, Position, positionRects } from './map';
import { C, COND, NUM, SANS, T } from './tokens';

/** B2 · Rescuer alert inbox. */
export function RescuerB() {
  const { width } = useViewport();
  const offline = useOffline();
  const step = phoneStep(width);
  const pad = step === 'xs' ? 14 : step === 'lg' ? 22 : 18;
  const short = step === 'xs' || step === 'sm';
  const open = INCIDENTS.filter((i) => i.status !== 'cerrado');
  // Nobody's alerts first: they are the ones that need a person.
  const ordered = [...open.filter((i) => !i.assignee), ...open.filter((i) => i.assignee)];

  return (
    <View style={{ height: '100%', background: C.white, color: C.ink, fontFamily: SANS, ['--screen-focus' as string]: C.cyan }}>
      <StatusBar background={C.white} tone="dark" />
      <View role="banner" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: `8px ${pad}px 10px` }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={T.headline} role="heading">
            Alertas activas
          </Txt>
          <Txt style={{ ...T.caption, color: offline ? C.ochreText : C.ink3, fontWeight: offline ? 700 : 500, ...NUM }}>
            {offline ? `Sin conexión · última consulta ${OFFLINE.rescuer.lastSync}` : `${RESCUER.team} · consulta ${RESCUER.lastSync}`}
          </Txt>
        </View>
        <View style={{ border: `1.5px solid ${C.ochreText}`, padding: '3px 7px 2px', marginTop: 4 }}>
          <Txt style={{ ...T.caps, color: C.ochreText, whiteSpace: 'nowrap' }}>Prueba local</Txt>
        </View>
      </View>

      <Scroll label="Bandeja de alertas">
        <View style={{ borderTop: `1px solid ${C.ruleStrong}`, borderBottom: `1px solid ${C.ruleStrong}` }}>
          <ParkMap
            theme={MAP}
            fit={{ points: [...open.map((i) => i.pos), RESCUER.pos], margin: 50, minSpan: 3200 }}
            height={{ xs: 136, sm: 160, md: 190, lg: 210 }[step]}
            label="Mapa con las alertas activas, marcadas con su folio, y tu posición"
            svgOverlay={(p) => (
              <>
                <PlaceSymbols p={p} places={PLACES} size={16} avoid={[...incidentRects(p, open, [RESCUER.pos]), ...positionRects(p, RESCUER.pos, 'Tú')]} />
                <IncidentMarks p={p} incidents={open} around={[RESCUER.pos]} />
                <Position p={p} pos={RESCUER.pos} accuracyM={10} label="Tú" />
                <Marginalia p={p} />
              </>
            )}
            overlay={() => <Attribution />}
          />
          {/* The sheet's margin line: which edition this is and when it was published. One line, so the first alert's action stays on screen. */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, padding: `4px ${pad}px 5px`, borderTop: `1px solid ${C.rule}`, background: C.sheet }}>
            <Txt style={{ ...T.caption, color: C.ink2, fontWeight: 600, whiteSpace: 'nowrap', ...NUM }}>
              {short ? `Ed. ${VISITOR.pack.version} · ${VISITOR.pack.publishedAt}` : `Edición ${VISITOR.pack.version} del ${VISITOR.pack.publishedAt}`}
            </Txt>
            <Txt style={{ ...T.caption, color: C.ink3, whiteSpace: 'nowrap' }}>{short ? 'Caminos sin validar' : 'Caminos OSM sin validar'}</Txt>
          </View>
        </View>

        {offline ? (
          <View role="status" style={{ gap: 8, padding: `10px ${pad}px 12px`, background: C.ochreTint, borderBottom: '1px solid #E8D29A' }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <Line name="alert" size={18} color={C.ochreText} />
              <Txt style={{ ...T.caption, flex: 1, color: C.ochreText }}>
                <b style={{ fontWeight: 700 }}>Lista de las {OFFLINE.rescuer.lastSync}, sin confirmar.</b> Puede haber alertas nuevas. Cambio tuyo esperando al
                servidor: {OFFLINE.rescuer.pending}.
              </Txt>
            </View>
            <Press label="Ver cambios pendientes" style={{ height: 48, border: `1px solid ${C.ochreText}`, alignItems: 'center', justifyContent: 'center' }} pressedStyle={{ background: '#F4E3B8' }}>
              <Txt style={{ ...T.data, fontWeight: 700, color: C.ochreText }}>Ver cambios pendientes</Txt>
            </Press>
          </View>
        ) : (
          <Press
            label="Edición del mapa de las 10:12: zona de riesgo nueva. Ver en el mapa"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, padding: `6px ${pad}px`, background: C.ochreTint, borderBottom: '1px solid #E8D29A' }}
          >
            <Line name="alert" size={18} color={C.ochreText} />
            <Txt style={{ ...T.caption, flex: 1, color: C.ochreText }}>
              <b style={{ fontWeight: 700 }}>Edición 10:12:</b> zona de riesgo «Ladera con deslave»
            </Txt>
            <Txt style={{ ...T.caption, fontWeight: 700, color: C.ochreText, textDecoration: 'underline', textUnderlineOffset: 3 }}>Ver</Txt>
          </Press>
        )}

        <View style={{ flexDirection: 'row', margin: `${short ? 10 : 12}px ${pad}px 2px`, border: `1px solid ${C.ink}` }} role="group" label="Filtro">
          {[
            { label: `Activas · ${open.length}`, on: true },
            { label: 'Todas', on: false },
            { label: 'Cerradas', on: false },
          ].map((option, i) => (
            <Press
              key={option.label}
              selected={option.on}
              label={option.label}
              style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', background: option.on ? C.ink : C.white, borderLeft: i === 0 ? undefined : `1px solid ${C.ink}` }}
            >
              <Txt style={{ ...T.data, fontWeight: 700, color: option.on ? C.white : C.ink }}>{option.label}</Txt>
            </Press>
          ))}
        </View>

        <View role="list" style={{ padding: `0 ${pad}px` }}>
          {ordered.map((incident) => (
            <Entry key={incident.folio} incident={incident} />
          ))}
        </View>
        <Txt style={{ ...T.caption, color: C.ink3, padding: `12px ${pad}px 20px` }}>
          El número del mapa es el folio. Lista confirmada por el servidor a las {offline ? OFFLINE.rescuer.lastSync : RESCUER.lastSync}.
        </Txt>
      </Scroll>

      <NavBar active="alerts" />
      <GestureArea background={C.white} tone="dark" />
    </View>
  );
}

function Entry({ incident }: { incident: Incident }) {
  const open = !incident.assignee;
  const deg = bearing(RESCUER.pos, incident.pos);
  const owner = incident.assignee?.me ? 'Asignado a ti' : incident.assignee?.team;
  return (
    <View role="listitem" style={{ flexDirection: 'row', gap: 10, padding: '12px 0', borderBottom: `1px solid ${C.rule}` }}>
      <View style={{ width: 40, alignItems: 'center' }}>
        <FolioBadge folio={incident.folio} priority={incident.priority} open={open} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Txt style={{ ...T.data, fontWeight: 700, flex: 1 }}>
            {incident.folio}
            <span style={{ fontWeight: 600, color: incident.priority === 'alta' ? C.red : C.ink3 }}> · {PRIORITY_LABEL[incident.priority]}</span>
          </Txt>
          <Txt style={{ ...T.title, ...NUM }}>{incident.ageMin}&nbsp;min</Txt>
        </View>
        <Txt style={{ ...T.body, fontWeight: 600 }}>{incident.title}</Txt>
        <Txt style={{ ...T.caption, color: C.ink2, ...NUM }}>
          {incident.reference} · {formatLat(incident.pos.lat)} {formatLon(incident.pos.lon)} {accuracy(incident.accuracyM)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
          <Txt style={{ ...T.caption, flex: 1, fontWeight: 600, color: open ? C.red : incident.assignee?.me ? C.cyan : C.ink3 }}>
            {open ? `${STATUS_LABEL[incident.status]} · sin asignar` : `${STATUS_LABEL[incident.status]} · ${owner}`}
          </Txt>
          <Txt style={{ ...T.caption, color: C.ink3, ...NUM }}>
            {formatDistance(rescuerDistance(incident))} {compass(deg)}
          </Txt>
        </View>
        {open ? (
          <Press
            label={`Ver ${incident.folio} y aceptarlo`}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, marginTop: 8, background: C.red, borderRadius: 2 }}
            pressedStyle={{ background: C.redPressed }}
          >
            <Txt style={{ ...T.body, fontWeight: 700, color: C.white }}>Ver y aceptar</Txt>
            <Line name="arrow" size={18} color={C.white} weight={1.8} />
          </Press>
        ) : null}
      </View>
    </View>
  );
}

const NAV: { id: string; label: string; icon: LineName }[] = [
  { id: 'alerts', label: 'Alertas', icon: 'bell' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'cases', label: 'Casos', icon: 'clipboard' },
  { id: 'profile', label: 'Perfil', icon: 'profile' },
];

function NavBar({ active }: { active: string }) {
  return (
    <View role="navigation" label="Secciones" style={{ flexDirection: 'row', height: 72, background: C.white, borderTop: `1px solid ${C.ruleStrong}` }}>
      {NAV.map((item) => {
        const on = item.id === active;
        return (
          <Press key={item.id} label={item.label} selected={on} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <View style={{ width: 56, height: 30, alignItems: 'center', justifyContent: 'center', background: on ? C.sepiaTint : 'transparent', borderRadius: 2 }}>
              <Line name={item.icon} size={22} color={on ? C.sepia : C.ink2} weight={on ? 1.9 : 1.5} />
              {item.id === 'alerts' ? (
                <View style={{ position: 'absolute', top: 1, right: 12, width: 9, height: 9, borderRadius: 5, background: C.red, border: `1.5px solid ${C.white}` }} />
              ) : null}
            </View>
            <Txt style={{ fontFamily: COND, fontSize: 12.5, lineHeight: '16px', fontWeight: on ? 700 : 600, color: on ? C.sepia : C.ink2 }}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}
