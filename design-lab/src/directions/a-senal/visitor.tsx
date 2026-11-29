import { accuracy, compass, formatDistance, nearVisitor, OFFLINE, PLACES, VISITOR } from '../../shared/data';
import { GestureArea, StatusBar } from '../../shared/device';
import { ParkMap } from '../../shared/park-map';
import { Press, Scroll, Txt, View } from '../../shared/rn';
import { useOffline } from '../../shared/scenario';
import { phoneStep, useViewport } from '../../shared/viewport';
import { Glyph, Sign, type GlyphName, type SignKind } from './icons';
import { Attribution, MAP, PlaceSigns, YouAreHere } from './map';
import { C, FONT, NUM, RADIUS, T } from './tokens';

/** A3 · Visitor home. */
export function VisitorA() {
  const { width } = useViewport();
  const offline = useOffline();
  const step = phoneStep(width);
  const pad = step === 'xs' ? 16 : step === 'lg' ? 24 : 20;
  const near = nearVisitor();
  const rows = [
    near.find((n) => n.place.kind === 'kit')!,
    near.find((n) => n.place.kind === 'riesgo')!,
    near.find((n) => n.place.kind === 'senal')!,
  ];
  const mapPoints = [VISITOR.pos, ...rows.map((r) => r.place.pos)];
  const gps = offline ? OFFLINE.visitor : VISITOR;

  return (
    <View style={{ height: '100%', background: C.white, color: C.ink, fontFamily: FONT, ['--screen-focus' as string]: C.blue }}>
      <StatusBar background={C.white} tone="dark" />
      <TestStrip pad={pad} />

      <Scroll label="Inicio">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: `14px ${pad}px 12px` }}>
          <View style={{ background: C.ink, borderRadius: RADIUS, padding: '6px 10px 4px' }}>
            <Txt style={{ ...T.label, color: C.white, letterSpacing: '0.04em' }}>MÁS BOSQUE MANU</Txt>
          </View>
          {step === 'xs' ? null : <Txt style={{ ...T.caption, color: C.ink3, textAlign: 'right' }}>Bosque La Primavera</Txt>}
        </View>

        <View role="status" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '10px 18px', padding: `2px ${pad}px 14px` }}>
          <StatusItem kind="gps" title={`GPS ${accuracy(gps.accuracyM)}`} detail={gps.gpsAge} />
          {offline ? (
            <StatusItem kind="offline" title="Sin conexión con el servidor" detail="Tu SOS se guardará en este teléfono" />
          ) : (
            <StatusItem kind="server" title="Servidor del parque" detail="Disponible" />
          )}
        </View>

        {offline ? (
          <View style={{ padding: `14px ${pad}px 16px`, gap: 12, borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` }} role="region" label="Tu solicitud">
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <Sign kind="pending" size={32} title="Sin confirmar" />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ ...T.body, fontWeight: 700 }}>Tu solicitud · {OFFLINE.visitor.request.label.replace('Solicitud ', '')}</Txt>
                <Txt style={{ ...T.body }}>{OFFLINE.visitor.request.state}</Txt>
                <Txt style={{ ...T.caption, color: C.ink3 }}>Nadie ha sido avisado todavía. {OFFLINE.visitor.request.retry}.</Txt>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Reintentar envío" filled />
              <Button label="Ver estado" />
            </View>
          </View>
        ) : (
          <Press
            label="Mapa actualizado a las 10:12. Ver en el mapa"
            style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 64, padding: `10px ${pad}px`, borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` }}
            pressedStyle={{ background: C.plate }}
          >
            <Sign kind="riesgo" size={30} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt style={T.label}>Mapa actualizado a las {VISITOR.update.publishedAt}</Txt>
              <Txt style={{ ...T.caption, color: C.ink2 }}>Nueva zona de riesgo · kit modificado · ya en este teléfono</Txt>
            </View>
            <Txt style={{ ...T.label, textDecoration: 'underline', textUnderlineOffset: 3 }}>Ver</Txt>
          </Press>
        )}

        <View style={{ padding: `22px ${pad}px 6px` }}>
          <Txt style={T.title} role="heading">
            Cerca de ti
          </Txt>
        </View>
        <View role="list">
          {rows.map(({ place, metres, deg }) => (
            <Press
              key={place.id}
              label={`${place.name}, a ${formatDistance(metres)} al ${compass(deg)}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, padding: `10px ${pad}px`, borderBottom: `1px solid ${C.line}` }}
              pressedStyle={{ background: C.plate }}
            >
              <Sign kind={place.kind} size={step === 'xs' ? 36 : 40} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Txt style={{ ...T.body, fontWeight: 700 }} lines={2}>
                    {place.name}
                  </Txt>
                  {place.isNew && !offline ? (
                    <View style={{ background: C.yellow, borderRadius: 3, padding: '2px 6px 1px' }}>
                      <Txt style={{ ...T.caption, fontWeight: 800 }}>NUEVA</Txt>
                    </View>
                  ) : null}
                </View>
                <Txt style={{ ...T.caption, color: C.ink3 }}>{place.note}</Txt>
              </View>
              <View style={{ alignItems: 'flex-end', minWidth: 58 }}>
                <Txt style={{ ...T.title, ...NUM }}>{formatDistance(metres)}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <View style={{ transform: `rotate(${Math.round(deg - 90)}deg)` }} label={`Hacia el ${compass(deg)}`}>
                    <Glyph name="arrow" size={14} color={C.ink} />
                  </View>
                  <Txt style={{ ...T.caption, color: C.ink3 }}>{compass(deg)}</Txt>
                </View>
              </View>
            </Press>
          ))}
        </View>

        <View style={{ padding: `18px ${pad}px 20px`, gap: 8 }}>
          <Press label="Abrir el plano sin conexión" style={{ borderRadius: RADIUS, overflow: 'hidden', border: `1px solid ${C.lineStrong}` }}>
            <ParkMap
              theme={MAP}
              fit={{ points: mapPoints, margin: 26, minSpan: 1400 }}
              height={step === 'lg' ? 200 : step === 'xs' ? 150 : 172}
              label="Plano local con tu posición, el kit médico, la zona de riesgo y la señal M-03"
              svgOverlay={(p) => (
                <>
                  <PlaceSigns p={p} places={PLACES} size={20} />
                  <YouAreHere p={p} pos={VISITOR.pos} accuracyM={gps.accuracyM} />
                </>
              )}
              overlay={() => <Attribution />}
            />
          </Press>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <Txt style={{ ...T.caption, color: C.ink3, flex: 1 }}>Plano local del {VISITOR.pack.publishedAt} · caminos de OpenStreetMap sin validar</Txt>
            <Txt style={{ ...T.caption, fontWeight: 800 }}>Abrir mapa</Txt>
          </View>
        </View>
      </Scroll>

      <SosField pad={pad} tall={step !== 'xs'} offline={offline} />
      <View style={{ height: 8, background: C.white }} />
      <NavBar active="home" />
      <GestureArea background={C.white} tone="dark" />
    </View>
  );
}

/** "Prueba local · No contacta al 911": on every visitor screen, opens the test settings. */
export function TestStrip({ pad }: { pad: number }) {
  return (
    <Press
      label="Prueba local. Las solicitudes llegan al servidor del proyecto, no al 911. Abre los ajustes de la prueba"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: `0 ${pad}px`, background: C.yellow }}
      pressedStyle={{ background: '#F0C000' }}
    >
      <Sign kind="caution" size={20} />
      <Txt style={{ ...T.label, flex: 1 }}>Prueba local · No contacta al 911</Txt>
      <Glyph name="chevron" size={16} />
    </Press>
  );
}

function StatusItem({ kind, title, detail }: { kind: SignKind; title: string; detail: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 140, flex: '1 1 140px' }}>
      <Sign kind={kind} size={26} />
      <View style={{ flex: 1 }}>
        <Txt style={{ ...T.label, ...NUM }}>{title}</Txt>
        <Txt style={{ ...T.caption, color: C.ink3 }}>{detail}</Txt>
      </View>
    </View>
  );
}

function Button({ label, filled = false }: { label: string; filled?: boolean }) {
  return (
    <Press
      label={label}
      style={{
        flex: 1,
        height: 48,
        borderRadius: RADIUS,
        alignItems: 'center',
        justifyContent: 'center',
        background: filled ? C.ink : C.white,
        border: `1.5px solid ${C.ink}`,
        color: filled ? C.white : C.ink,
      }}
      pressedStyle={{ opacity: 0.85 }}
    >
      <Txt style={{ ...T.body, fontWeight: 700, color: filled ? C.white : C.ink }}>{label}</Txt>
    </Press>
  );
}

function SosField({ pad, tall, offline }: { pad: number; tall: boolean; offline: boolean }) {
  return (
    <Press
      label={offline ? 'SOS, solicitar ayuda. Sin conexión: la solicitud se guardará en este teléfono' : 'SOS, solicitar ayuda. Abre la confirmación'}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, height: tall ? 104 : 92, padding: `0 ${pad}px`, background: C.red, color: C.white }}
      pressedStyle={{ background: C.redPressed }}
    >
      <Sign kind="sos" size={tall ? 48 : 40} />
      <Txt style={{ ...(tall ? T.display : T.headline), color: C.white }}>SOS</Txt>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={{ ...T.title, color: C.white }}>Solicitar ayuda</Txt>
        <Txt style={{ ...T.caption, color: C.onRed }}>{offline ? 'Sin conexión: se guarda en este teléfono' : 'Sin registro · Envío no garantizado'}</Txt>
      </View>
    </Press>
  );
}

const NAV: { id: string; label: string; icon: GlyphName }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'tips', label: 'Consejos', icon: 'book' },
];

function NavBar({ active }: { active: string }) {
  return (
    <View role="navigation" label="Secciones" style={{ flexDirection: 'row', height: 72, background: C.white, borderTop: `1px solid ${C.line}` }}>
      {NAV.map((item) => {
        const on = item.id === active;
        return (
          <Press key={item.id} label={item.label} selected={on} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <View style={{ width: 56, height: 32, borderRadius: RADIUS, background: on ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Glyph name={item.icon} size={22} color={on ? C.white : C.ink2} />
            </View>
            <Txt style={{ ...T.caption, fontWeight: on ? 800 : 600, color: on ? C.ink : C.ink2 }}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}
