import { accuracy, INCIDENTS, NAV, NOW, OFFLINE, PANEL, PLACES, PRIORITY_LABEL, STATUS_LABEL, TODAY_LONG, type Incident, type PlaceKind } from '../../shared/data';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { useViewport } from '../../shared/viewport';
import { Cut, CutPress } from './cut';
import { Facet, PlaceIcon, type FacetName } from './icons';
import { Attribution, Incidents, MAP, PlaceTiles, SLAB_MAP } from './map';
import { C, FONT, NUM, SHARP_NUM, T } from './tokens';

const NAV_ICON: FacetName[] = ['home', 'bell', 'team', 'map', 'doc', 'chart', 'gear'];

/** C1 · Admin dashboard. */
export function AdminC() {
  const { width } = useViewport();
  const rail: 'full' | 'icons' | 'none' = width >= 1200 ? 'full' : width >= 900 ? 'icons' : 'none';
  const phone = width < 700;
  const pad = phone ? 16 : 28;
  const twoCol = width >= 1100;
  const open = INCIDENTS.filter((i) => i.status !== 'cerrado');
  // Every incident without a team lives in the slab: the oldest in full, the others listed.
  const waiting = open.filter((i) => !i.assignee);
  const first = waiting[0];
  const offline = useOffline();
  const heading = offline
    ? 'Sin conexión con el servidor del parque'
    : waiting.length === 0
      ? 'Todos los incidentes tienen equipo'
      : waiting.length === 1
        ? 'Una alerta espera equipo'
        : `${waiting.length} alertas esperan equipo`;

  return (
    <View style={{ height: '100%', flexDirection: 'row', background: C.jal, color: C.ink, fontFamily: FONT, ['--screen-focus' as string]: C.thermal }}>
      {rail !== 'none' ? <Rail compact={rail === 'icons'} /> : null}
      <View style={{ flex: 1 }}>
        <TopBar withMenu={rail === 'none'} phone={phone} testChip={rail !== 'full'} />
        <Scroll label="Panel general">
          <View style={{ padding: `${phone ? 18 : 24}px ${pad}px ${pad}px`, gap: phone ? 18 : 24 }}>
            <View style={{ gap: 4 }}>
              <Txt style={T.headline} role="heading">
                {heading}
              </Txt>
              <Txt style={{ ...T.caption, color: offline ? C.sulfurText : C.ink3, fontWeight: offline ? 600 : 500, ...NUM }}>
                {offline
                  ? `Se muestran los datos de las ${OFFLINE.panel.dataAt}: entonces una alerta esperaba equipo`
                  : `Panel general · ${TODAY_LONG}, ${NOW} · servidor del parque ${PANEL.kpis.dbMs}\u00A0ms · actualizado ${PANEL.updated}`}
              </Txt>
            </View>

            <View style={{ flexDirection: twoCol ? 'row' : 'column', gap: 24, alignItems: 'stretch' }}>
              {first ? (
              <Cut fill={C.obsidian} cut={18} style={{ flex: twoCol ? 1.25 : undefined, padding: phone ? 16 : 22, gap: 14 }} label={`Incidentes sin asignar: ${waiting.length}`} role="region">
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: '4px 10px' }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                    <polygon points="8,1 15,8 8,15 1,8" fill={C.lava} />
                  </svg>
                  <Txt style={{ ...T.label, color: C.sulfur, flex: 1, minWidth: 200 }}>
                    Sin asignar desde las {first.receivedAt} · hace {first.ageMin}&nbsp;min{offline ? ` · dato de las ${OFFLINE.panel.dataAt}` : ''}
                  </Txt>
                  <Txt style={{ ...T.caption, color: C.onObsidian2 }}>Prioridad {PRIORITY_LABEL[first.priority].toLocaleLowerCase('es-MX')}</Txt>
                </View>
                <View style={{ flexDirection: phone ? 'column' : 'row', gap: 18, alignItems: phone ? 'stretch' : 'flex-start' }}>
                  <View style={{ flex: 1, gap: 10 }}>
                    <View style={{ gap: 2 }}>
                      <Txt style={{ ...T.display, color: C.onObsidian, ...SHARP_NUM }}>{first.folio}</Txt>
                      <Txt style={{ ...T.title, color: C.onObsidian }}>{first.title}</Txt>
                    </View>
                    <View style={{ gap: 6 }}>
                      <SlabFact icon="senal" text={`${first.reference} · Circuito del Encino`} />
                      <SlabFact icon="crosshair" text={`GPS del teléfono ${accuracy(first.accuracyM)}`} />
                      <SlabFact icon="clock" text="Recibido desde la app del visitante" />
                    </View>
                  </View>
                  <View style={{ width: phone ? '100%' : '46%', minWidth: phone ? undefined : 200 }}>
                    <ParkMap
                      theme={SLAB_MAP}
                      center={first.pos}
                      span={1500}
                      height={phone ? 150 : 172}
                      label={`Ubicación de ${first.folio} cerca de la ${first.reference}`}
                      svgOverlay={(p) => (
                        <>
                          <PlaceTiles p={p} places={PLACES} size={15} avoid={[first]} />
                          <Incidents p={p} incidents={[first]} />
                        </>
                      )}
                      overlay={() => <Attribution onDark />}
                    />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  <CutPress label={`Asignar equipo a ${first.folio}`} fill={C.lava} pressedFill={C.lavaPressed} cut={10} style={{ height: 48, padding: '0 20px', gap: 10 }}>
                    <Txt style={{ ...T.body, fontWeight: 600, color: '#FFFFFF' }}>Asignar equipo</Txt>
                    <Facet name="arrow" size={17} color="#FFFFFF" />
                  </CutPress>
                  <Press
                    label={`Ver el detalle de ${first.folio}`}
                    style={{ height: 48, padding: '0 20px', alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.onObsidian2}` }}
                    pressedStyle={{ background: C.obsidian2 }}
                  >
                    <Txt style={{ ...T.body, fontWeight: 600, color: C.onObsidian }}>Ver detalle</Txt>
                  </Press>
                </View>
                {waiting.slice(1).map((incident) => (
                  <Press
                    key={incident.folio}
                    label={`También sin equipo: ${incident.folio}, ${incident.title}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, borderTop: `1px solid ${C.obsidianLine}`, paddingTop: 8 }}
                  >
                    <Txt style={{ ...T.label, color: C.onObsidian, flex: 1, ...NUM }}>
                      {incident.folio} · {incident.title} · {incident.reference}
                    </Txt>
                    <Txt style={{ ...T.caption, color: C.sulfur }}>hace {incident.ageMin}&nbsp;min</Txt>
                    <Facet name="chevron" size={14} color={C.onObsidian2} />
                  </Press>
                ))}
              </Cut>
              ) : null}

              <Figures columns={twoCol ? 2 : phone ? 2 : 4} />
            </View>

            <View style={{ flexDirection: twoCol ? 'row' : 'column', gap: 24 }}>
              <View style={{ flex: twoCol ? 1.35 : undefined, background: C.jalLight }} role="region" label="Mapa del bosque">
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '14px 16px 12px' }}>
                  <Txt style={T.title} role="heading">
                    Mapa del bosque
                  </Txt>
                  <Txt style={{ ...T.caption, color: C.ink3 }}>Caminos OSM sin validar</Txt>
                </View>
                {/* On phones the river's name would run into the place tiles. */}
                <ParkMap
                  theme={phone ? { ...MAP, riverLabel: null } : MAP}
                  fit={{ points: [...open.map((i) => i.pos), ...PLACES.map((p) => p.pos)], margin: 50, minSpan: 7000 }}
                  height={phone ? 280 : 400}
                  label="Mapa con los incidentes abiertos y los puntos del parque"
                  svgOverlay={(p) => (
                    <>
                      <PlaceTiles p={p} places={PLACES} size={17} avoid={open} labels />
                      <Incidents p={p} incidents={open} labels />
                    </>
                  )}
                  overlay={() => <Attribution />}
                />
                <MapLegend />
              </View>
              <View style={{ flex: twoCol ? 1 : undefined }} role="region" label="Incidentes abiertos">
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingBottom: 6, borderBottom: `1px solid ${C.jalLine}` }}>
                  <Txt style={T.title} role="heading">
                    Incidentes abiertos
                  </Txt>
                  <Txt style={{ ...T.caption, color: C.ink3 }}>{PANEL.kpis.last24h} en las últimas 24 h</Txt>
                </View>
                {open.map((incident) => (
                  <Row key={incident.folio} incident={incident} />
                ))}
              </View>
            </View>

            <View style={{ flexDirection: width >= 900 ? 'row' : 'column', gap: 24 }}>
              <View style={{ flex: 1.35 }} role="region" label="Actividad">
                <Txt style={{ ...T.title, paddingBottom: 6, borderBottom: `1px solid ${C.jalLine}` }} role="heading">
                  Actividad de hoy
                </Txt>
                {PANEL.activity.map((a) => (
                  <View key={a.time + a.text} style={{ flexDirection: 'row', gap: 16, padding: '11px 0', borderBottom: `1px solid ${C.jalLine}` }}>
                    <Txt style={{ ...T.label, width: 48, ...SHARP_NUM }}>{a.time}</Txt>
                    <Txt style={{ ...T.body, flex: 1, color: C.ink2 }}>{a.text}</Txt>
                  </View>
                ))}
              </View>
              <View style={{ flex: 1 }} role="region" label="Equipos">
                <Txt style={{ ...T.title, paddingBottom: 6, borderBottom: `1px solid ${C.jalLine}` }} role="heading">
                  Equipos
                </Txt>
                {PANEL.teams.map((team) => (
                  <View key={team.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: '11px 0', borderBottom: `1px solid ${C.jalLine}` }}>
                    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                      <polygon points="5,0 10,5 5,10 0,5" fill={team.state === 'En línea' ? C.thermal : C.jalLine} />
                    </svg>
                    <Txt style={{ ...T.body, fontWeight: 600, flex: 1 }}>{team.name}</Txt>
                    <Txt style={{ ...T.caption, color: team.state === 'En línea' ? C.thermal : C.ink3, fontWeight: 500 }}>
                      {team.state} · {team.open} abiertos
                    </Txt>
                  </View>
                ))}
              </View>
            </View>

            <Txt style={{ ...T.caption, color: C.ink3 }}>
              Prueba local: cifras del servidor del parque. No hay conexión con el 911 ni con otros servicios de emergencia.
            </Txt>
          </View>
        </Scroll>
      </View>
    </View>
  );
}

function Rail({ compact }: { compact: boolean }) {
  return (
    <View role="navigation" label="Navegación principal" style={{ width: compact ? 84 : 228, background: C.jalDeep, padding: compact ? '18px 10px' : '20px 14px', gap: 4 }}>
      <View style={{ padding: compact ? '0 0 20px' : '0 8px 24px', alignItems: compact ? 'center' : 'flex-start', gap: 2 }}>
        <Txt style={{ ...T.title, fontWeight: 700, fontVariationSettings: '"SHRP" 100', letterSpacing: '-0.01em' }}>{compact ? 'MBM' : 'Más Bosque Manu'}</Txt>
        {compact ? null : <Txt style={{ ...T.caption, color: C.ink2 }}>Administración</Txt>}
      </View>
      {NAV.map((label, index) => {
        const on = index === 0;
        const inner = (
          <>
            <Facet name={NAV_ICON[index]} size={20} color={on ? C.ink : C.ink2} weight={on ? 2.2 : 1.8} />
            {compact ? null : <Txt style={{ ...T.label, fontWeight: on ? 600 : 500, color: on ? C.ink : C.ink2 }}>{label}</Txt>}
          </>
        );
        return on ? (
          <Press
            key={label}
            label={label}
            selected
            style={{ flexDirection: 'row', alignItems: 'center', height: 44, padding: compact ? 0 : '0 12px', justifyContent: compact ? 'center' : 'flex-start', gap: 12, background: C.jalLight }}
          >
            {inner}
          </Press>
        ) : (
          <Press
            key={label}
            label={label}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: compact ? 'center' : 'flex-start', gap: 12, height: 44, padding: compact ? 0 : '0 12px' }}
            pressedStyle={{ background: C.jal }}
          >
            {inner}
          </Press>
        );
      })}
      {compact ? null : (
        // With the icon rail the top bar carries the «Prueba local» chip instead.
        <>
          <View style={{ flex: 1 }} />
          <View style={{ background: C.sulfur, padding: '12px 14px', gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Facet name="alert" size={16} color={C.obsidian} />
              <Txt style={{ ...T.label, color: C.obsidian }}>Prueba local</Txt>
            </View>
            <Txt style={{ ...T.caption, color: C.obsidian }}>Datos del servidor del parque, sin conexión al 911</Txt>
          </View>
        </>
      )}
    </View>
  );
}

function TopBar({ withMenu, phone, testChip }: { withMenu: boolean; phone: boolean; testChip: boolean }) {
  return (
    <View role="banner" style={{ flexDirection: 'row', alignItems: 'center', gap: phone ? 6 : 12, height: 64, padding: `0 ${phone ? 8 : 28}px`, borderBottom: `1px solid ${C.jalLine}` }}>
      {withMenu ? (
        <>
          <Press label="Abrir el menú" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Facet name="menu" size={22} />
          </Press>
          {phone ? null : <Txt style={{ ...T.title, fontWeight: 700, fontVariationSettings: '"SHRP" 100' }}>Más Bosque Manu</Txt>}
        </>
      ) : null}
      {withMenu ? (
        <View style={{ flex: 1 }} />
      ) : (
        <View style={{ flex: 1, maxWidth: 420, flexDirection: 'row', alignItems: 'center', gap: 10, height: 42, padding: '0 14px', background: C.jalLight }}>
          <Facet name="search" size={18} color={C.ink3} />
          <Txt style={{ ...T.body, color: C.ink3 }}>Buscar folio, lugar o rescatista</Txt>
        </View>
      )}
      {withMenu ? (
        <Press label="Buscar" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Facet name="search" size={21} />
        </Press>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {testChip ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, padding: '0 10px 0 9px', background: C.sulfur }} label="Prueba local: datos del servidor del parque, sin conexión al 911">
          <Facet name="alert" size={15} color={C.obsidian} />
          <Txt style={{ ...T.caption, fontWeight: 600, color: C.obsidian, whiteSpace: 'nowrap' }}>Prueba local</Txt>
        </View>
      ) : null}
      <Press label="Alertas: 1 sin asignar" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Facet name="bell" size={22} />
        <svg width="12" height="12" viewBox="0 0 12 12" style={{ position: 'absolute', top: 8, right: 8 }} aria-hidden>
          <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" fill={C.lava} stroke={C.jal} strokeWidth="1.5" />
        </svg>
      </Press>
      <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', background: C.jalDeep }} label={PANEL.user}>
        <Txt style={{ ...T.label, fontWeight: 600 }}>{PANEL.initials}</Txt>
      </View>
    </View>
  );
}

function SlabFact({ icon, text }: { icon: FacetName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Facet name={icon} size={16} color={C.thermalBright} />
      <Txt style={{ ...T.caption, color: C.onObsidian2, ...NUM }}>{text}</Txt>
    </View>
  );
}

/** Key figures as large numerals on jal: no boxes, ruled. */
function Figures({ columns }: { columns: number }) {
  const { kpis } = PANEL;
  const items: { value: string; label: string; detail: string }[] = [
    { value: String(kpis.open), label: 'incidentes abiertos', detail: 'el primero a las 09:32' },
    { value: `${kpis.teamsOn}/${kpis.teamsTotal}`, label: 'equipos en turno', detail: 'Alfa y Bravo en línea' },
    { value: kpis.acceptMedian, label: 'aceptación, mediana de hoy', detail: '3 incidentes aceptados' },
    { value: PANEL.release.publishedAt, label: 'mapa publicado', detail: `versión ${PANEL.release.version} · ${PANEL.release.drafts} borrador` },
  ];
  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' }}>
      {items.map((item, i) => (
        <View
          key={item.label}
          style={{
            width: `${100 / columns}%`,
            padding: '14px 16px 16px 0',
            borderTop: `1px solid ${C.jalLine}`,
            borderLeft: i % columns === 0 ? undefined : `1px solid ${C.jalLine}`,
            paddingLeft: i % columns === 0 ? 0 : 16,
            gap: 2,
          }}
        >
          <Txt style={{ ...T.display, ...SHARP_NUM }}>{item.value}</Txt>
          <Txt style={{ ...T.label, color: C.ink }}>{item.label}</Txt>
          <Txt style={{ ...T.caption, color: C.ink3 }}>{item.detail}</Txt>
        </View>
      ))}
    </View>
  );
}

function Row({ incident }: { incident: Incident }) {
  const open = !incident.assignee;
  return (
    <Press
      label={`${incident.folio}, ${incident.title}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: '12px 0', borderBottom: `1px solid ${C.jalLine}` }}
      pressedStyle={{ background: C.jalDeep }}
    >
      <View style={{ width: 52 }}>
        <Txt style={{ ...T.headline, ...SHARP_NUM }}>{incident.ageMin}</Txt>
        <Txt style={{ ...T.caption, color: C.ink3 }}>min</Txt>
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt style={{ ...T.caption, color: incident.priority === 'alta' ? C.lavaText : C.ink3, fontWeight: 600, ...NUM }}>
          {incident.folio} · {PRIORITY_LABEL[incident.priority]}
        </Txt>
        <Txt style={{ ...T.body, fontWeight: 600 }}>{incident.title}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt style={{ ...T.caption, color: C.ink3 }}>{incident.reference}</Txt>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 1 }}>
        <Txt style={{ ...T.label, color: open ? C.lavaText : C.ink }}>{STATUS_LABEL[incident.status]}</Txt>
        <Txt style={{ ...T.caption, color: open ? C.lavaText : C.ink3, fontWeight: open ? 600 : 500 }}>{open ? 'Sin asignar' : incident.assignee!.name}</Txt>
      </View>
    </Press>
  );
}

/** What the map's marks mean: help points light, wayfinding black, risk sulfur, incidents lava. */
function MapLegend() {
  const items: { kind: PlaceKind; label: string }[] = [
    { kind: 'kit', label: 'Kit médico' },
    { kind: 'auxilio', label: 'Auxilio' },
    { kind: 'riesgo', label: 'Zona de riesgo' },
    { kind: 'acceso', label: 'Acceso' },
    { kind: 'mirador', label: 'Mirador' },
    { kind: 'senal', label: 'Señal' },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '8px 16px', padding: '12px 16px 14px' }} label="Leyenda del mapa">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
          <polygon points="9,1 17,9 9,17 1,9" fill={C.lava} />
        </svg>
        <Txt style={{ ...T.caption, color: C.ink2 }}>Incidente; aro si no tiene equipo</Txt>
      </View>
      {items.map((item) => (
        <View key={item.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <PlaceIcon kind={item.kind} size={16} />
          <Txt style={{ ...T.caption, color: C.ink2 }}>{item.label}</Txt>
        </View>
      ))}
    </View>
  );
}
