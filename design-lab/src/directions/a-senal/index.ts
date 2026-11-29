import type { Proposal } from '../types';
import { AdminA } from './admin';
import { IconSheet } from './icons';
import { RescuerA } from './rescuer';
import { C, FONT } from './tokens';
import { VisitorA } from './visitor';

export const proposalA: Proposal = {
  id: 'a',
  letter: 'A',
  name: 'Señal',
  tagline: 'La señalética de Protección Civil: la forma dice qué es, el color qué tan urgente.',
  concept:
    'Cada lugar y cada estado se dibuja como una señal que cualquier persona en México ya sabe leer: cuadrado para información, triángulo para precaución, rojo para emergencia. Las tres apps comparten las mismas placas, así que un kit médico es el mismo cuadro verde en el mapa, en la lista y en el flujo de SOS.',
  decisions: [
    {
      title: 'Color solo con significado',
      body: 'Rojo emergencia, amarillo precaución o sin confirmar, verde seguro o confirmado, azul información. La interfaz es blanco y tinta; el color aparece cuando dice algo.',
    },
    {
      title: 'Placas de señal en lugar de iconos decorativos',
      body: 'Pictogramas sólidos sobre placas con forma, un significado por placa: el triángulo solo para peligros, la prioridad como placa roja que pierde intensidad y un pictograma propio para cada estado del incidente. Se lee aunque no se distinga el color.',
    },
    {
      title: 'El SOS como señal de emergencia',
      body: 'Un campo rojo a todo lo ancho, fijo sobre la barra de navegación: siempre al alcance del pulgar y nunca tapado por el contenido.',
    },
    {
      title: 'Listas en columnas fijas',
      body: 'Prioridad, folio y lugar, tiempo y estado siempre en la misma columna. Un cambio de estado cambia la fila, no reacomoda la lista.',
    },
    {
      title: 'Overpass, una sola familia',
      body: 'Heredera de la tipografía de carreteras. Seis tamaños y nada más; los números en ancho fijo para folios, horas y distancias.',
    },
  ],
  palette: [
    { name: 'Tinta', hex: C.ink, role: 'Texto, paneles, barra lateral' },
    { name: 'Aluminio', hex: C.plate, role: 'Fondo de trabajo' },
    { name: 'Blanco', hex: C.white, role: 'Superficies' },
    { name: 'Rojo seguridad', hex: C.red, role: 'Emergencia, SOS, sin asignar' },
    { name: 'Amarillo seguridad', hex: C.yellow, role: 'Precaución, prueba local, sin confirmar' },
    { name: 'Verde seguridad', hex: C.green, role: 'Kits, confirmado por el servidor' },
    { name: 'Azul seguridad', hex: C.blue, role: 'Información, posición GPS' },
  ],
  type: {
    family: 'Overpass (SIL OFL)',
    specimen: 'SOS 0253 · Señal M-07 a 420 m',
    style: { fontFamily: FONT, fontSize: 26, lineHeight: '32px', fontWeight: 800 },
    detail: '40 · 28 · 20 · 16 · 14 · 12; pesos 400, 600, 700, 800 y 900',
  },
  Icons: IconSheet,
  screens: { admin: AdminA, rescuer: RescuerA, visitor: VisitorA },
};
