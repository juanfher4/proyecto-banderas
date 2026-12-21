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

// Filtro de Mapbox: solo los polígonos vigentes en ese año (inicio y fin incluidos),
// con el mismo criterio que estaVigente() en utilidades/periodo.js.
function filtroVigente(año) {
  return ['all', ['<=', ['get', 'inicio'], año], ['>=', ['get', 'fin'], año]];
}

// Borde del país abierto en el panel: mismo amarillo que el borde de su bandera
const estiloResaltado = {
  'line-color': '#fbbf24',
  'line-width': 2.5
};

// año: año del deslizador.
// paisSeleccionadoId: id del país abierto en el panel (o null si no hay ninguno).
// beforeId: id de la primera capa de etiquetas del estilo base, para que
// los nombres de ciudades y países queden por encima de los rellenos.
export default function CapaFronteras({ año, paisSeleccionadoId, beforeId }) {
  // Number(): el GeoJSON guarda inicio/fin como números y Mapbox no compara número con texto
  const añoNum = Number(año);
  const filtro = filtroVigente(añoNum);

  // Solo los polígonos del país seleccionado vigentes en este año.
  // Con null se compara con '' y ningún polígono coincide: no se resalta nada.
  const filtroResaltado = [
    'all',
    ['==', ['get', 'pais'], paisSeleccionadoId ?? ''],
    ['<=', ['get', 'inicio'], añoNum],
    ['>=', ['get', 'fin'], añoNum]
  ];

  // Las capas se insertan en este orden justo debajo de beforeId,
  // así que el resaltado queda por encima del contorno normal.
  return (
    <Source id="fronteras" type="geojson" data="/fronteras/iberia.geojson">
      <Layer id="fronteras-relleno" type="fill" paint={estiloRelleno} filter={filtro} beforeId={beforeId} />
      <Layer id="fronteras-contorno" type="line" paint={estiloContorno} filter={filtro} beforeId={beforeId} />
      <Layer id="fronteras-resaltado" type="line" paint={estiloResaltado} filter={filtroResaltado} beforeId={beforeId} />
    </Source>
  );
}
