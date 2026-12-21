// ==========================================
// FRONTERAS · 2. GENERAR iberia.geojson
// ==========================================
// Uso (desde frontend/): npm run fronteras:generar
//
// 1. Recorta las piezas (piezas.mjs) a partir de Natural Earth 1:10m y de los límites
//    municipales de Olivenza y Táliga (OpenStreetMap). Las piezas no se solapan.
// 2. Las simplifica todas juntas (mapshaper, con keep-shapes): los bordes compartidos se
//    simplifican igual a ambos lados, así que no aparecen grietas ni solapes.
// 3. Para cada país y año, reúne las partes que posee y las agrupa en bloques conectados.
//    Cada bloque se fusiona (dissolve) en un solo polígono, y los años consecutivos con el
//    mismo bloque se unen en un único periodo { inicio, fin }.
//    Resultado: las islas que no cambian salen una sola vez (1700–2026) y solo se versiona
//    lo que cambia (la península, Menorca…), sin líneas internas al seleccionar un país.
// 4. Redondea a 4 decimales (~10 m) y escribe public/fronteras/iberia.geojson
//    con propiedades { pais, inicio, fin } numéricas.

import { readFile, writeFile } from 'node:fs/promises';
import mapshaper from 'mapshaper';
import osmtogeojson from 'osmtogeojson';
import * as turf from '@turf/turf';
import { rutaFuente, SALIDA_GEOJSON } from './rutas.mjs';
import { PIEZAS, PARTES_SEPARADAS_DE_ESPANA, AÑO_MIN, AÑO_MAX } from './piezas.mjs';

// Porcentaje de vértices que se conserva al simplificar (con keep-shapes)
const SIMPLIFICACION = '60%';
const DECIMALES = 4;

// La frontera del Guadiana de Natural Earth 1:10m está generalizada y queda entre 0,6 y 2,5 km
// al oeste del límite real de Olivenza (OSM). Sin ajuste, esa franja seguiría siendo "España"
// en 1700–1800 y separaría Olivenza de Portugal. Se añade a Olivenza la parte de España que está
// a menos de esta distancia a la vez de Olivenza y de Portugal.
const AJUSTE_OLIVENZA_KM = 3;

const leerJSON = async (nombre) => JSON.parse(await readFile(rutaFuente(nombre), 'utf8'));

// ---------- 1. Datos de entrada ----------
const naturalEarth = await leerJSON('ne_10m_admin_0_countries.geojson');
const CODIGOS_NE = ['ESP', 'PRT', 'GIB', 'AND'];
const paises = {
  type: 'FeatureCollection',
  features: naturalEarth.features
    .filter((f) => CODIGOS_NE.includes(f.properties.ADM0_A3))
    .map((f) => ({ type: 'Feature', properties: { cod: f.properties.ADM0_A3 }, geometry: f.geometry }))
};
if (paises.features.length !== CODIGOS_NE.length) throw new Error('Natural Earth: faltan países');

const osm = osmtogeojson(await leerJSON('osm_olivenza_taliga.json'));
const municipios = {
  type: 'FeatureCollection',
  features: osm.features
    .filter((f) => String(f.id).startsWith('relation/') && /Polygon/.test(f.geometry.type))
    .map((f) => ({ type: 'Feature', properties: { nombre: f.properties.name }, geometry: f.geometry }))
};
if (municipios.features.length !== 2) throw new Error('OSM: se esperaban 2 municipios (Olivenza y Táliga)');

// Zona de Olivenza = municipios (OSM) + franja hasta la frontera generalizada de Natural Earth
const olivenzaOSM = turf.union(municipios);
const portugalNE = paises.features.find((f) => f.properties.cod === 'PRT');
const franja = turf.intersect(
  turf.featureCollection([
    turf.buffer(olivenzaOSM, AJUSTE_OLIVENZA_KM, { units: 'kilometers' }),
    turf.buffer(portugalNE, AJUSTE_OLIVENZA_KM, { units: 'kilometers' })
  ])
);
const zonaOlivenza = turf.featureCollection([
  franja ? turf.union(turf.featureCollection([olivenzaOSM, franja])) : olivenzaOSM
]);

// ---------- 2. Piezas recortadas y simplificadas (todo en un mismo conjunto topológico) ----------
const sep = (n) => {
  const c = PARTES_SEPARADAS_DE_ESPANA[n];
  return `this.centroidX > ${c.oeste} && this.centroidX < ${c.este} && this.centroidY > ${c.sur} && this.centroidY < ${c.norte}`;
};
const comandos = [
  '-i paises.json municipios.json combine-files',
  '-rename-layers paises,oli',
  '-dissolve target=oli',
  `-filter 'cod === "ESP"' target=paises + name=esp`,
  '-clip oli target=esp + name=olivenza',
  '-erase oli target=esp + name=espana',
  `-filter 'cod !== "ESP"' target=paises + name=otros`,
  `-each 'pieza = "olivenza"' target=olivenza`,
  `-each 'pieza = "espana"' target=espana`,
  `-each 'pieza = ({ PRT: "portugal", GIB: "gibraltar", AND: "andorra" })[cod]' target=otros`,
  '-merge-layers target=olivenza,espana,otros name=piezas force',
  '-filter-fields pieza target=piezas',
  '-explode target=piezas',
  `-each 'if (pieza === "espana" && ${sep('menorca')}) pieza = "menorca"' target=piezas`,
  `-each 'if (pieza === "espana" && ${sep('chafarinas')}) pieza = "chafarinas"' target=piezas`,
  `-simplify ${SIMPLIFICACION} keep-shapes target=piezas`,
  '-o piezas.json format=geojson target=piezas'
].join(' ');

const salida = await mapshaper.applyCommands(comandos, {
  'paises.json': paises,
  'municipios.json': zonaOlivenza
});
const partes = JSON.parse(salida['piezas.json']).features.map((f, i) => ({
  id: i,
  pieza: f.properties.pieza,
  geometry: f.geometry
}));

for (const nombre of Object.keys(PIEZAS)) {
  const suyas = partes.filter((p) => p.pieza === nombre);
  if (suyas.length === 0) throw new Error(`La pieza "${nombre}" no tiene ninguna parte`);
  const km2 = suyas.reduce((s, p) => s + turf.area(p.geometry), 0) / 1e6;
  console.log(`· ${nombre}: ${suyas.length} parte(s), ${km2.toFixed(1)} km²`);
}

// ---------- 3. Bloques conectados por país y año ----------
// Dos partes son vecinas si comparten al menos un tramo de borde (2 vértices idénticos)
const clave = (c) => `${c[0]},${c[1]}`;
const verticesDe = (g) => {
  const anillos = g.type === 'Polygon' ? g.coordinates : g.coordinates.flat();
  return new Set(anillos.flat().map(clave));
};
const vertices = partes.map((p) => verticesDe(p.geometry));
const vecinos = partes.map(() => new Set());
for (let a = 0; a < partes.length; a++) {
  for (let b = a + 1; b < partes.length; b++) {
    let comunes = 0;
    for (const v of vertices[a]) if (vertices[b].has(v) && ++comunes >= 2) break;
    if (comunes >= 2) { vecinos[a].add(b); vecinos[b].add(a); }
  }
}

const dueñoEn = (pieza, año) => PIEZAS[pieza].find((d) => año >= d.inicio && año <= d.fin)?.pais ?? null;

// (pais|ids del bloque) -> lista de años
const añosPorBloque = new Map();
for (let año = AÑO_MIN; año <= AÑO_MAX; año++) {
  const porPais = new Map();
  for (const p of partes) {
    const pais = dueñoEn(p.pieza, año);
    if (!pais) continue;
    if (!porPais.has(pais)) porPais.set(pais, new Set());
    porPais.get(pais).add(p.id);
  }
  for (const [pais, ids] of porPais) {
    const vistos = new Set();
    for (const inicio of ids) {
      if (vistos.has(inicio)) continue;
      const bloque = [];
      const pila = [inicio];
      vistos.add(inicio);
      while (pila.length) {
        const actual = pila.pop();
        bloque.push(actual);
        for (const v of vecinos[actual]) if (ids.has(v) && !vistos.has(v)) { vistos.add(v); pila.push(v); }
      }
      const k = `${pais}|${bloque.sort((x, y) => x - y).join(',')}`;
      if (!añosPorBloque.has(k)) añosPorBloque.set(k, []);
      añosPorBloque.get(k).push(año);
    }
  }
}

// Tramos de años consecutivos -> grupos (pais, inicio, fin) con sus bloques
const grupos = new Map();
for (const [k, años] of añosPorBloque) {
  const [pais, idsTexto] = k.split('|');
  const ids = idsTexto.split(',').map(Number);
  let desde = años[0];
  for (let i = 1; i <= años.length; i++) {
    if (i < años.length && años[i] === años[i - 1] + 1) continue;
    const g = `${pais}|${desde}|${años[i - 1]}`;
    if (!grupos.has(g)) grupos.set(g, { pais, inicio: desde, fin: años[i - 1], bloques: [] });
    grupos.get(g).bloques.push(ids);
    desde = años[i];
  }
}

// ---------- 4. Fusionar cada bloque y escribir el resultado ----------
const redondear = (n) => Math.round(n * 10 ** DECIMALES) / 10 ** DECIMALES;
function limpiarAnillo(anillo) {
  const r = [];
  for (const c of anillo) {
    const p = [redondear(c[0]), redondear(c[1])];
    const u = r[r.length - 1];
    if (!u || u[0] !== p[0] || u[1] !== p[1]) r.push(p);
  }
  return r.length >= 4 ? r : null; // anillo degenerado tras redondear
}

async function fusionar(ids) {
  const fc = {
    type: 'FeatureCollection',
    features: ids.map((id) => ({ type: 'Feature', properties: {}, geometry: partes[id].geometry }))
  };
  const r = await mapshaper.applyCommands('-i bloque.json -dissolve -o salida.json format=geojson', {
    'bloque.json': fc
  });
  // Sin propiedades, mapshaper escribe una GeometryCollection en vez de una FeatureCollection
  const salidaBloque = JSON.parse(r['salida.json']);
  const geometrias = salidaBloque.features ? salidaBloque.features.map((f) => f.geometry) : salidaBloque.geometries;
  if (geometrias.length !== 1) throw new Error(`dissolve devolvió ${geometrias.length} geometrías`);
  const g = geometrias[0];
  return g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
}

const features = [];
for (const g of [...grupos.values()].sort((a, b) => a.pais.localeCompare(b.pais) || a.inicio - b.inicio || b.fin - a.fin)) {
  const poligonos = [];
  for (const ids of g.bloques) poligonos.push(...(await fusionar(ids)));
  const limpios = [];
  for (const pol of poligonos) {
    const anillos = pol.map(limpiarAnillo);
    if (!anillos[0]) throw new Error(`${g.pais} ${g.inicio}–${g.fin}: un polígono desaparece al redondear`);
    limpios.push(anillos.filter(Boolean));
  }
  features.push({
    type: 'Feature',
    properties: { pais: g.pais, inicio: Number(g.inicio), fin: Number(g.fin) },
    geometry: limpios.length === 1 ? { type: 'Polygon', coordinates: limpios[0] } : { type: 'MultiPolygon', coordinates: limpios }
  });
}

const texto = JSON.stringify({ type: 'FeatureCollection', features }) + '\n';
await writeFile(SALIDA_GEOJSON, texto);

console.log(`\n✓ ${features.length} polígonos → ${SALIDA_GEOJSON} (${(Buffer.byteLength(texto) / 1024).toFixed(1)} KB)`);
for (const f of features) {
  const p = f.properties;
  const n = f.geometry.type === 'Polygon' ? 1 : f.geometry.coordinates.length;
  console.log(`  ${p.pais} ${p.inicio}–${p.fin}  (${n} polígono${n > 1 ? 's' : ''})`);
}
