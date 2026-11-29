import type { Proposal } from '../types';
import { AdminC } from './admin';
import { IconSheet } from './icons';
import { RescuerC } from './rescuer';
import { C, FONT } from './tokens';
import { VisitorC } from './visitor';

export const proposalC: Proposal = {
  id: 'c',
  letter: 'C',
  name: 'Caldera',
  tagline: 'Jal y obsidiana del volcán de La Primavera: suelo claro para lo tranquilo, una losa negra para lo urgente.',
  concept:
    'La Primavera es una caldera volcánica: su suelo es jal, la piedra pómez clara, y entre él aparece la obsidiana. Toda la interfaz descansa sobre jal y en cada pantalla hay una sola losa de obsidiana con esquinas talladas: la que contiene lo que necesita a una persona ahora. Para el visitante es el SOS; para el rescatista, la alerta que nadie ha tomado; para la coordinación, el incidente sin equipo.',
  decisions: [
    {
      title: 'Una sola losa por pantalla',
      body: 'El único bloque oscuro marca la única acción urgente. Todo lo demás se ordena en filas tranquilas sobre jal, sin tarjetas.',
    },
    {
      title: 'Esquinas talladas',
      body: 'La losa y los botones principales llevan esquinas cortadas, como la obsidiana tallada. En la app se dibujan con SVG detrás del contenido, sin módulos nativos nuevos.',
    },
    {
      title: 'Iconos facetados',
      body: 'Solo segmentos rectos a 2 px: cabezas hexagonales, lentes octagonales, ninguna curva. Una familia reconocible que no viene de un set genérico.',
    },
    {
      title: 'Colores del volcán, no del bosque',
      body: 'Sin verde de marca: lava para emergencia, azufre para lo nuevo o pendiente, el turquesa de las aguas termales para lo confirmado y la posición.',
    },
    {
      title: 'Geologica con filo',
      body: 'Una familia; en tamaños grandes activa sus terminales afiladas (eje SHRP) y en texto corrido queda limpia. Las cifras grandes, como la edad de cada alerta, ordenan las listas.',
    },
  ],
  palette: [
    { name: 'Jal', hex: C.jal, role: 'Fondo, todo lo tranquilo' },
    { name: 'Jal claro', hex: C.jalLight, role: 'Superficies, navegación' },
    { name: 'Jal profundo', hex: C.jalDeep, role: 'Barra lateral, selección' },
    { name: 'Obsidiana', hex: C.obsidian, role: 'La losa de la acción urgente' },
    { name: 'Lava', hex: C.lava, role: 'SOS, emergencia, sin asignar' },
    { name: 'Azufre', hex: C.sulfur, role: 'Nuevo, pendiente, prueba local' },
    { name: 'Termal', hex: C.thermal, role: 'Confirmado, posición, en línea' },
  ],
  type: {
    family: 'Geologica (SIL OFL)',
    specimen: 'MBM-0253 · 420 m',
    style: { fontFamily: FONT, fontSize: 30, lineHeight: '36px', fontWeight: 700, fontVariationSettings: '"SHRP" 100', fontVariantNumeric: 'tabular-nums' },
    detail: '44 · 28 · 19 · 16 · 14 · 12.5; filo (SHRP) en cifras y títulos',
  },
  Icons: IconSheet,
  screens: { admin: AdminC, rescuer: RescuerC, visitor: VisitorC },
};
