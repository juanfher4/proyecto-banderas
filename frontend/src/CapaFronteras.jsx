// ==========================================
// CAPA DE FRONTERAS (polígonos GeoJSON)
// ==========================================
// Dibuja los territorios de public/fronteras/ con un relleno suave y un contorno.
// Cada polígono solo guarda { pais, inicio, fin }: el color y el resto de datos
// del país salen de paises.json, enlazados por el id.

import { Source, Layer } from 'react-map-gl';
import paises from './paises.json';

// Color para polígonos de países que aún no están en paises.json
const COLOR_POR_DEFECTO = '#9ca3af';

// Expresión de Mapbox: ['match', ['get', 'pais'], 'ESP', '#f87171', 'PRT', '#34d399', gris]
const colorPorPais = [
  'match',
  ['get', 'pais'],
  ...paises.flatMap((pais) => [pais.id, pais.color ?? COLOR_POR_DEFECTO]),
  COLOR_POR_DEFECTO
];

const estiloRelleno = {
  'fill-color': colorPorPais,
  'fill-opacity': 0.2
};

const estiloContorno = {
  'line-color': '#e5e7eb',
  'line-opacity': 0.6,
  'line-width': 1
};

// beforeId: id de la primera capa de etiquetas del estilo base, para que
// los nombres de ciudades y países queden por encima de los rellenos.
export default function CapaFronteras({ beforeId }) {
  return (
    <Source id="fronteras" type="geojson" data="/fronteras/iberia.geojson">
      <Layer id="fronteras-relleno" type="fill" paint={estiloRelleno} beforeId={beforeId} />
      <Layer id="fronteras-contorno" type="line" paint={estiloContorno} beforeId={beforeId} />
    </Source>
  );
}
