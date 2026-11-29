import { accuracy, compass, formatDistance, formatLat, formatLon, nearVisitor, OFFLINE, PLACES, VISITOR } from '../../shared/data';
import { GestureArea, StatusBar } from '../../shared/device';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { phoneStep, useViewport } from '../../shared/viewport';
import { Line, MapSymbol, type LineName } from './icons';
import { Attribution, MAP, Marginalia, PlaceSymbols, Position, positionRects } from './map';
import { C, COND, NUM, SANS, T } from './tokens';

/** B3 · Visitor home. */
export function VisitorB() {
  const { width } = useViewport();
  const offline = useOffline();
  const step = phoneStep(width);
  const pad = step === 'xs' ? 14 : step === 'lg' ? 22 : 18;
  // Short enough that the nearest kit is on screen without scrolling, even at 320 x 640.
  const mapH = { xs: 160, sm: 210, md: 240, lg: 280 }[step];
  const compact = step === 'xs' || step === 'sm';
  const near = nearVisitor();
  // The kit leads: it is what a visitor looks for; then what changed, then where they are.
  const rows = [
    near.find((n) => n.place.kind === 'kit')!,
    near.find((n) => n.place.kind === 'riesgo')!,
    near.find((n) => n.place.kind === 'senal')!,
    near.find((n) => n.place.kind === 'mirador')!,
  ];
  const framed = [VISITOR.pos, ...rows.slice(0, 3).map((n) => n.place.pos)];
  const gps = offline ? OFFLINE.visitor : VISITOR;

  return (
    <View style={{ height: '100%', background: C.white, color: C.ink, fontFamily: SANS, ['--screen-focus' as string]: C.cyan }}>
      <StatusBar background={C.white} tone="dark" />
      <TestStrip pad={pad} />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, padding: `12px ${pad}px 10px` }} role="banner">
        <Txt style={{ ...T.caps, color: C.sepia, letterSpacing: '0.14em' }}>Más Bosque Manu</Txt>
        <Txt style={{ ...T.caption, color: C.ink3, ...NUM, textAlign: 'right' }}>Edición {VISITOR.pack.version} · 28 nov 10:12</Txt>
      </View>

      <Scroll label="Inicio">
        <Press label="Abrir el plano sin conexión con tu posición" style={{ borderTop: `1px solid ${C.ruleStrong}` }}>
          <ParkMap
            theme={MAP}
            // The bottom margin keeps the places clear of the scale bar, so the risk zone keeps its label.
            fit={{ points: framed, margin: compact ? 34 : 56, marginBottom: compact ? 54 : 60, minSpan: 1500 }}
            height={mapH}
            label="Plano local: tu posición, el kit médico más cercano, la zona de riesgo nueva y la señal M-03"
            svgOverlay={(p) => (
              <>
                <PlaceSymbols p={p} places={PLACES} size={20} labels avoid={positionRects(p, VISITOR.pos, 'Tú')} />
                <Position p={p} pos={VISITOR.pos} accuracyM={gps.accuracyM} label="Tú" />
                <Marginalia p={p} />
              </>
            )}
            overlay={() => <Attribution />}
          />
        </Press>
        <View role="status" style={{ padding: `9px ${pad}px 10px`, gap: 4, borderTop: `1px solid ${C.ruleStrong}`, borderBottom: `1px solid ${C.ruleStrong}` }}>
          <Fact icon="crosshair" tone={C.cyan} text={`${formatLat(VISITOR.pos.lat)} · ${formatLon(VISITOR.pos.lon)} · ${accuracy(gps.accuracyM)} · GPS ${gps.gpsAge}`} />
          {offline ? (
            <Fact icon="alert" tone={C.ochreText} strong text="Sin conexión con el servidor · tu SOS se guardará en este teléfono" />
          ) : (
            <Fact icon="server" tone={C.cyan} text={step === 'xs' ? 'Servidor disponible · caminos sin validar' : 'Servidor del parque disponible · caminos OSM sin validar'} />
          )}
        </View>

        {offline ? (
          <View role="region" label="Tu solicitud" style={{ gap: 10, padding: `12px ${pad}px 14px`, background: C.ochreTint, borderBottom: '1px solid #E8D29A' }}>
            <View style={{ gap: 2 }}>
              <Txt style={{ ...T.body, fontWeight: 700 }}>Guardada en este teléfono a las 10:23, sin enviar</Txt>
              <Txt style={{ ...T.caption, color: C.ink2 }}>Nadie ha sido avisado todavía. {OFFLINE.visitor.request.retry}.</Txt>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Press label="Reintentar envío" style={{ flex: 1, height: 48, background: C.ink, alignItems: 'center', justifyContent: 'center' }} pressedStyle={{ opacity: 0.85 }}>
                <Txt style={{ ...T.data, fontWeight: 700, color: C.white }}>Reintentar envío</Txt>
              </Press>
              <Press label="Ver estado" style={{ flex: 1, height: 48, border: `1px solid ${C.ink}`, background: C.white, alignItems: 'center', justifyContent: 'center' }} pressedStyle={{ background: C.sheet }}>
                <Txt style={{ ...T.data, fontWeight: 700 }}>Ver estado</Txt>
              </Press>
            </View>
          </View>
        ) : (
          <Press
            label="Edición actualizada a las 10:12. Ver los cambios en el mapa"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, padding: `8px ${pad}px`, background: C.ochreTint, borderBottom: '1px solid #E8D29A' }}
          >
            <Line name="alert" size={20} color={C.ochreText} />
            <Txt style={{ ...T.caption, flex: 1, color: C.ochreText }}>
              {step === 'xs' ? (
                <>
                  <b style={{ fontWeight: 700 }}>Nueva edición {VISITOR.update.publishedAt}</b> · riesgo y kit
                </>
              ) : (
                <>
                  <b style={{ fontWeight: 700 }}>Edición actualizada a las {VISITOR.update.publishedAt}:</b> zona de riesgo nueva y kit modificado, ya guardados.
                </>
              )}
            </Txt>
            <Txt style={{ ...T.caption, fontWeight: 700, color: C.ochreText, textDecoration: 'underline', textUnderlineOffset: 3 }}>Ver</Txt>
          </Press>
        )}

        <View style={{ padding: `${compact ? 12 : 16}px ${pad}px 6px` }}>
          <Txt style={{ ...T.caps, color: C.ink3 }} role="heading">
            Cerca de ti
          </Txt>
        </View>
        <View role="list" style={{ borderTop: `1px solid ${C.rule}`, margin: `0 ${pad}px` }}>
          {rows.map(({ place, metres, deg }) => (
            <Press
              key={place.id}
              label={`${place.name}, ${formatDistance(metres)} al ${compass(deg)}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, padding: '10px 0', borderBottom: `1px solid ${C.rule}` }}
              pressedStyle={{ background: C.sheet }}
            >
              <MapSymbol kind={place.kind} size={26} />
              <View style={{ flex: 1, gap: 1 }}>
                <Txt style={{ ...T.body, fontWeight: 600 }}>
                  {place.name}
                  {place.isNew && !offline ? <span style={{ color: C.red, fontWeight: 700 }}> · nueva</span> : null}
                </Txt>
                <Txt style={{ ...T.caption, color: C.ink3 }}>{place.note}</Txt>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt style={{ ...T.title, ...NUM }}>{formatDistance(metres)}</Txt>
                <Txt style={{ ...T.caption, color: C.ink3, ...NUM }}>
                  {compass(deg)} {Math.round(deg)}°
                </Txt>
              </View>
            </Press>
          ))}
        </View>
        <View style={{ height: 16 }} />
      </Scroll>

      {/* SOS docked above the navigation: it states what the request will carry. */}
      <Press
        label={offline ? 'SOS, solicitar ayuda. Sin conexión: se guarda en este teléfono con tu posición' : 'SOS, solicitar ayuda con tu posición. Abre la confirmación'}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, height: compact ? 68 : 76, padding: `0 ${pad}px`, background: C.red, color: C.white, borderTop: `1px solid ${C.redPressed}` }}
        pressedStyle={{ background: C.redPressed }}
      >
        <Txt style={{ ...T.display, color: C.white }}>SOS</Txt>
        <View style={{ width: 1, alignSelf: 'stretch', margin: compact ? '16px 0' : '18px 0', background: 'rgba(255,255,255,0.5)' }} />
        <View style={{ flex: 1 }}>
          <Txt style={{ ...T.body, fontWeight: 700, color: C.white }}>Solicitar ayuda</Txt>
          <Txt style={{ ...T.caption, color: '#FFF1EC', ...NUM }}>
            {offline ? 'Sin conexión: se guarda en este teléfono' : `Con tu posición ${accuracy(gps.accuracyM)} · envío no garantizado`}
          </Txt>
        </View>
        <Line name="chevron" size={20} color={C.white} weight={1.8} />
      </Press>

      <NavBar active="home" />
      <GestureArea background={C.white} tone="dark" />
    </View>
  );
}

export function TestStrip({ pad }: { pad: number }) {
  return (
    <Press
      label="Prueba local. Las solicitudes llegan al servidor del proyecto, no al 911. Abre los ajustes de la prueba"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: `0 ${pad}px`, background: C.ochre }}
      pressedStyle={{ background: '#B57A0B' }}
    >
      <Line name="alert" size={18} color={C.ink} weight={1.8} />
      <Txt style={{ ...T.data, fontWeight: 700, color: C.ink, flex: 1 }}>Prueba local · No contacta al 911</Txt>
      <Line name="chevron" size={16} color={C.ink} weight={1.8} />
    </Press>
  );
}

function Fact({ icon, text, tone, strong = false }: { icon: LineName; text: string; tone: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
      <Line name={icon} size={16} color={tone} />
      <Txt style={{ ...T.caption, flex: 1, color: strong ? tone : C.ink2, fontWeight: strong ? 700 : 500, ...NUM }}>{text}</Txt>
    </View>
  );
}

const NAV: { id: string; label: string; icon: LineName }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'tips', label: 'Consejos', icon: 'book' },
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
            </View>
            <Txt style={{ fontFamily: COND, fontSize: 12.5, lineHeight: '16px', fontWeight: on ? 700 : 600, color: on ? C.sepia : C.ink2 }}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}
