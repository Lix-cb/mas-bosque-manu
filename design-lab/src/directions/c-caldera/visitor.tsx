import { accuracy, compass, formatDistance, NB, nearVisitor, OFFLINE, PLACES, VISITOR } from '../../shared/data';
import { GestureArea, StatusBar } from '../../shared/device';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { phoneStep, useViewport } from '../../shared/viewport';
import { Cut, CutPress } from './cut';
import { Facet, PlaceIcon, type FacetName } from './icons';
import { Attribution, MAP, PlaceTiles, Position } from './map';
import { C, FONT, NUM, SHARP_NUM, T } from './tokens';

/** Non-breaking spaces and hyphens keep "190 m" and "Señal M-03" on one line. */
const keep = (text: string) => text.replace(/ /g, '\u00A0').replace(/-/g, '\u2011');

/** C3 · Visitor home. */
export function VisitorC() {
  const { width } = useViewport();
  const step = phoneStep(width);
  const pad = step === 'xs' ? 16 : step === 'lg' ? 24 : 20;
  const near = nearVisitor();
  const sign = near.find((n) => n.place.kind === 'senal')!;
  const kit = near.find((n) => n.place.kind === 'kit')!;
  const risk = near.find((n) => n.place.kind === 'riesgo')!;
  const offline = useOffline();
  const gps = offline ? OFFLINE.visitor : VISITOR;
  const split = (metres: number) => {
    const [value, unit] = formatDistance(metres).split(NB);
    return { value, unit };
  };

  return (
    <View style={{ height: '100%', background: C.jal, color: C.ink, fontFamily: FONT, ['--screen-focus' as string]: C.thermal }}>
      <StatusBar background={C.jal} tone="dark" />
      <TestStrip pad={pad} />

      <Scroll label="Inicio">
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, padding: `14px ${pad}px 0` }}>
          <Txt style={{ ...T.title, fontWeight: 700, fontVariationSettings: '"SHRP" 100', letterSpacing: '-0.01em' }}>Más Bosque Manu</Txt>
          {step === 'xs' ? null : <Txt style={{ ...T.caption, color: C.ink3 }}>Bosque La Primavera</Txt>}
        </View>

        <View style={{ padding: `${step === 'xs' ? 18 : 26}px ${pad}px 0`, gap: 6 }}>
          <Txt style={T.headline} role="heading">
            Estás a {keep(formatDistance(sign.metres))} de la {keep(sign.place.name)}
          </Txt>
          <Txt style={{ ...T.caption, color: C.ink3 }}>Al {compass(sign.deg)} de tu posición · plano guardado en este teléfono</Txt>
        </View>

        <View style={{ flexDirection: 'row', margin: `${step === 'xs' ? 16 : 22}px ${pad}px 0`, borderTop: `1px solid ${C.jalLine}`, borderBottom: `1px solid ${C.jalLine}` }}>
          {[
            { n: kit, label: 'Kit médico', detail: `${kit.place.name.replace('Kit médico — ', '')} ·${NB}${compass(kit.deg)}`, tone: C.ink },
            { n: risk, label: offline ? 'Zona de riesgo' : 'Zona de riesgo nueva', detail: `${risk.place.name} ·${NB}${compass(risk.deg)}`, tone: C.sulfurText },
          ].map((fact, i) => {
            const d = split(fact.n.metres);
            return (
              <Press
                key={fact.label}
                label={`${fact.label}: ${formatDistance(fact.n.metres)} al ${compass(fact.n.deg)}`}
                style={{ flex: 1, padding: `14px ${i === 0 ? 12 : 0}px 14px ${i === 0 ? 0 : 14}px`, borderLeft: i === 0 ? undefined : `1px solid ${C.jalLine}`, gap: 4 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Txt style={{ ...T.display, ...SHARP_NUM }}>{d.value}</Txt>
                  <Txt style={{ ...T.title, color: C.ink2 }}>{d.unit}</Txt>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <PlaceIcon kind={fact.n.place.kind} size={16} />
                  <Txt style={{ ...T.label, color: fact.tone }}>{fact.label}</Txt>
                </View>
                <Txt style={{ ...T.caption, color: C.ink3 }}>{fact.detail}</Txt>
              </Press>
            );
          })}
        </View>

        <Press label="Abrir el plano sin conexión" style={{ margin: `18px ${pad}px 0`, background: C.jalLight }}>
          <ParkMap
            theme={MAP}
            fit={{ points: [VISITOR.pos, sign.place.pos, kit.place.pos, risk.place.pos], margin: 26, minSpan: 1200 }}
            height={step === 'xs' ? 130 : step === 'lg' ? 180 : 156}
            label="Plano local con tu posición, la señal, el kit médico y la zona de riesgo"
            svgOverlay={(p) => (
              <>
                <PlaceTiles p={p} places={PLACES} size={17} keepClear={[VISITOR.pos]} />
                <Position p={p} pos={VISITOR.pos} accuracyM={gps.accuracyM} />
              </>
            )}
            overlay={() => <Attribution />}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '9px 12px' }}>
            <Txt style={{ ...T.caption, color: C.ink3, flex: 1, ...NUM }}>Plano local del {VISITOR.pack.publishedAt} · caminos sin validar</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Txt style={T.label}>Mapa</Txt>
              <Facet name="chevron" size={14} />
            </View>
          </View>
        </Press>

        {offline ? (
          <View style={{ height: 18 }} />
        ) : (
          <Press
            label="Mapa actualizado a las 10:12. Ver en el mapa"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, margin: `10px ${pad}px 14px` }}
          >
            <View style={{ width: 10, height: 10, background: C.sulfur, transform: 'rotate(45deg)', margin: '0 4px' }} />
            <View style={{ flex: 1 }}>
              <Txt style={{ ...T.label }}>Mapa actualizado a las {VISITOR.update.publishedAt}</Txt>
              <Txt style={{ ...T.caption, color: C.ink3 }}>Zona de riesgo nueva y kit modificado, ya guardados</Txt>
            </View>
            <Txt style={{ ...T.label, textDecoration: 'underline', textUnderlineOffset: 3 }}>Ver</Txt>
          </Press>
        )}
      </Scroll>

      <Cut fill={C.obsidian} corners="top" cut={18} style={{ padding: `16px ${pad}px 16px`, gap: 12 }} label="Pedir ayuda" role="region">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '6px 16px' }} role="status">
          <Status icon="crosshair" text={`GPS ${accuracy(gps.accuracyM)} · ${gps.gpsAge}`} />
          {offline ? (
            <Status icon="alert" tone={C.sulfur} text="Sin conexión con el servidor · tu SOS se guardará" />
          ) : (
            <Status icon="server" text="Servidor del parque disponible" />
          )}
        </View>
        {offline ? (
          <View style={{ flexDirection: step === 'xs' ? 'column' : 'row', alignItems: step === 'xs' ? 'stretch' : 'center', gap: 10, padding: '10px 0', borderTop: `1px solid ${C.obsidianLine}`, borderBottom: `1px solid ${C.obsidianLine}` }}>
            <View style={{ flex: 1, gap: 1 }}>
              <Txt style={{ ...T.label, color: C.onObsidian }}>Tu solicitud de las 10:23</Txt>
              <Txt style={{ ...T.caption, color: C.sulfur }}>{OFFLINE.visitor.request.state} · nadie ha sido avisado</Txt>
            </View>
            <Press
              label="Reintentar envío"
              style={{ height: 48, padding: '0 16px', alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.onObsidian2}` }}
              pressedStyle={{ background: C.obsidian2 }}
            >
              <Txt style={{ ...T.label, color: C.onObsidian }}>Reintentar envío</Txt>
            </Press>
          </View>
        ) : null}
        <CutPress
          label={offline ? 'SOS, solicitar ayuda. Sin conexión: se guarda en este teléfono' : 'SOS, solicitar ayuda. Abre la confirmación'}
          fill={C.lava}
          pressedFill={C.lavaPressed}
          cut={12}
          style={{ height: step === 'xs' ? 70 : 82, padding: '0 18px', justifyContent: 'flex-start', gap: 16 }}
        >
          <Txt style={{ ...T.display, color: '#FFFFFF' }}>SOS</Txt>
          <View style={{ flex: 1 }}>
            <Txt style={{ ...T.title, color: '#FFFFFF', fontWeight: 600 }}>Solicitar ayuda</Txt>
            <Txt style={{ ...T.caption, color: '#FFFFFF', fontWeight: 500 }}>{offline ? 'Sin conexión: se guarda en este teléfono' : 'Sin registro · Envío no garantizado'}</Txt>
          </View>
        </CutPress>
      </Cut>

      <NavBar active="home" />
      <GestureArea background={C.jalLight} tone="dark" />
    </View>
  );
}

export function TestStrip({ pad }: { pad: number }) {
  return (
    <Press
      label="Prueba local. Las solicitudes llegan al servidor del proyecto, no al 911. Abre los ajustes de la prueba"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: `0 ${pad}px`, background: C.sulfur }}
    >
      <Facet name="alert" size={17} color={C.obsidian} />
      <Txt style={{ ...T.label, color: C.obsidian, flex: 1 }}>Prueba local · No contacta al 911</Txt>
      <Facet name="chevron" size={14} color={C.obsidian} />
    </Press>
  );
}

function Status({ icon, text, tone = C.thermalBright }: { icon: FacetName; text: string; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Facet name={icon} size={15} color={tone} />
      <Txt style={{ ...T.caption, color: tone === C.thermalBright ? C.onObsidian2 : tone, ...NUM }}>{text}</Txt>
    </View>
  );
}

const NAV: { id: string; label: string; icon: FacetName }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'tips', label: 'Consejos', icon: 'book' },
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
            </View>
            <Txt style={{ ...T.caption, fontWeight: on ? 600 : 500, color: on ? C.ink : C.ink3 }}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}
