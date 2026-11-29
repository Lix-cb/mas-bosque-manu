import type { Proposal } from '../types';
import { AdminB } from './admin';
import { IconSheet } from './icons';
import { RescuerB } from './rescuer';
import { C, COND } from './tokens';
import { VisitorB } from './visitor';

export const proposalB: Proposal = {
  id: 'b',
  letter: 'B',
  name: 'Carta',
  tagline: 'La carta topográfica del INEGI: cada mapa dice dónde estás y qué tan reciente es.',
  concept:
    'El bosque como una hoja levantada en campo. Todas las pantallas llevan el margen de la carta: coordenadas en el marco, escala, norte y la edición con su fecha de publicación. La posición y la vigencia de la información se dicen siempre, no se suponen. El mapa es el protagonista en las tres apps.',
  decisions: [
    {
      title: 'El margen como firma',
      body: 'Marcas de coordenadas en minutos de arco, barra de escala alterna y flecha al norte en cada mapa. La actualización del mapa se presenta como una nueva edición de la hoja, con fecha y hora.',
    },
    {
      title: 'Simbología en lugar de pines',
      body: 'Kits, accesos, miradores y señales con los símbolos de una carta; las zonas de riesgo se dibujan como área achurada de su radio real, no como un punto.',
    },
    {
      title: 'El folio une mapa y registro',
      body: 'Cada incidente lleva su folio corto («253») en el mapa y en la lista, el mismo que se dice por radio. El tamaño del círculo dice la prioridad y un aro marca el que nadie atiende.',
    },
    {
      title: 'Sepia de relieve para la marca, cian para la posición',
      body: 'Papel y tinta como base; el sepia de las curvas de nivel es el color de la marca, el cian del agua marca dónde estás y el rojo queda solo para emergencias.',
    },
    {
      title: 'Sofia Sans y su versión condensada',
      body: 'Texto corrido en Sofia Sans; datos, encabezados y nombres de lugar en la condensada, con versalitas espaciadas como en la rotulación de los mapas.',
    },
  ],
  palette: [
    { name: 'Tinta', hex: C.ink, role: 'Texto, trazo, marco' },
    { name: 'Papel', hex: C.sheet, role: 'Fondo de la hoja' },
    { name: 'Blanco', hex: C.white, role: 'Superficies' },
    { name: 'Sepia relieve', hex: C.sepia, role: 'Marca, selección' },
    { name: 'Cian levantamiento', hex: C.cyan, role: 'Posición, enlaces, en línea' },
    { name: 'Rojo levantamiento', hex: C.red, role: 'Emergencia, sin asignar' },
    { name: 'Ocre', hex: C.ochre, role: 'Pendiente, prueba local' },
  ],
  type: {
    family: 'Sofia Sans y Sofia Sans Condensed (SIL OFL)',
    specimen: '20°39′01″ N · 103°33′52″ O',
    style: { fontFamily: COND, fontSize: 26, lineHeight: '32px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
    detail: '32 (solo el SOS) · 26 · 19 · 15 · 12.5; versalitas espaciadas para lugares y encabezados de margen',
  },
  Icons: IconSheet,
  screens: { admin: AdminB, rescuer: RescuerB, visitor: VisitorB },
};
