// ==========================================
// FRONTERAS · 3. VALIDAR iberia.geojson
// ==========================================
// Uso (desde frontend/): npm run fronteras:validar
//
// Comprueba el archivo FINAL (ya redondeado a 4 decimales), tal como lo carga el mapa:
//  1. Peso < 200 KB, propiedades { pais, inicio, fin } con fechas numéricas y coordenadas ≤ 4 decimales.
//  2. Todos los polígonos tienen área positiva.
//  3. En cada tramo de años, ningún par de polígonos se solapa (área común ≤ tolerancia).
//  4. En cada tramo, dos polígonos del mismo país no se tocan (si se tocaran habría una costura
//     sin fusionar y saldría una línea amarilla interna al seleccionar ese país).
//  5. Puntos de control (Gibraltar, Ceuta, Melilla, Menorca, Chafarinas, Olivenza, islas…):
//     cada año caen en un único polígono y es del dueño que marca piezas.mjs.
//  6. El área total solo cambia cuando cambia el conjunto de piezas con dueño (detecta huecos).

import { readFile } from 'node:fs/promises';
import * as turf from '@turf/turf';
import { SALIDA_GEOJSON } from './rutas.mjs';
import { PIEZAS, PUNTOS_DE_CONTROL, AÑO_MIN, AÑO_MAX } from './piezas.mjs';

const PESO_MAX_KB = 200;
const DECIMALES_MAX = 4;
const TOLERANCIA_SOLAPE_M2 = 1; // 1 m²: cualquier solape real es mucho mayor
const TOLERANCIA_AREA_TOTAL_KM2 = 0.01;

const errores = [];
const error = (msg) => errores.push(msg);

// Opcional: otra ruta como argumento (npm run fronteras:validar -- otro.geojson)
const RUTA = process.argv[2] ?? SALIDA_GEOJSON;
const texto = await readFile(RUTA, 'utf8');
const datos = JSON.parse(texto);
const features = datos.features;

// ---------- 1. Formato ----------
const kb = Buffer.byteLength(texto) / 1024;
if (kb >= PESO_MAX_KB) error(`Pesa ${kb.toFixed(1)} KB (máximo ${PESO_MAX_KB} KB)`);

let maxDecimales = 0;
const contarDecimales = (n) => (String(n).split('.')[1] ?? '').length;
for (const [i, f] of features.entries()) {
  const p = f.properties ?? {};
  const nombre = `#${i} ${p.pais} ${p.inicio}–${p.fin}`;
  const claves = Object.keys(p).sort().join(',');
  if (claves !== 'fin,inicio,pais') error(`${nombre}: propiedades inesperadas (${claves})`);
  if (typeof p.pais !== 'string' || !p.pais) error(`${nombre}: pais no es texto`);
  for (const campo of ['inicio', 'fin']) {
    if (typeof p[campo] !== 'number' || !Number.isInteger(p[campo])) error(`${nombre}: ${campo} no es un número entero`);
  }
  if (p.inicio > p.fin || p.inicio < AÑO_MIN || p.fin > AÑO_MAX) error(`${nombre}: periodo fuera de rango`);
  if (!['Polygon', 'MultiPolygon'].includes(f.geometry?.type)) error(`${nombre}: geometría ${f.geometry?.type}`);
  for (const c of f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2)) {
    maxDecimales = Math.max(maxDecimales, contarDecimales(c[0]), contarDecimales(c[1]));
  }
  // ---------- 2. Área positiva de cada polígono ----------
  const poligonos = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const [j, pol] of poligonos.entries()) {
    if (!(turf.area(turf.polygon(pol)) > 0)) error(`${nombre}: el polígono ${j} tiene área 0`);
  }
}
if (maxDecimales > DECIMALES_MAX) error(`Hay coordenadas con ${maxDecimales} decimales (máximo ${DECIMALES_MAX})`);

// ---------- Tramos de años en los que el conjunto de polígonos vigentes es constante ----------
const cortes = new Set([AÑO_MIN]);
for (const f of features) { cortes.add(f.properties.inicio); if (f.properties.fin < AÑO_MAX) cortes.add(f.properties.fin + 1); }
for (const piezas of Object.values(PIEZAS)) for (const d of piezas) { cortes.add(d.inicio); if (d.fin < AÑO_MAX) cortes.add(d.fin + 1); }
const inicios = [...cortes].filter((a) => a >= AÑO_MIN && a <= AÑO_MAX).sort((a, b) => a - b);
const tramos = inicios.map((a, i) => [a, (inicios[i + 1] ?? AÑO_MAX + 1) - 1]);

const vigentesEn = (año) => features.filter((f) => año >= f.properties.inicio && año <= f.properties.fin);
const dueñoEn = (pieza, año) => PIEZAS[pieza].find((d) => año >= d.inicio && año <= d.fin)?.pais ?? null;
const cajasSeCruzan = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const etiqueta = (f) => `${f.properties.pais} ${f.properties.inicio}–${f.properties.fin}`;
const cajas = new Map(features.map((f) => [f, turf.bbox(f)]));

let maxSolapeM2 = 0;
const areasPorFirma = new Map();

for (const [desde, hasta] of tramos) {
  const vigentes = vigentesEn(desde);

  // ---------- 3 y 4. Solapes y costuras ----------
  for (let a = 0; a < vigentes.length; a++) {
    for (let b = a + 1; b < vigentes.length; b++) {
      const fa = vigentes[a], fb = vigentes[b];
      if (!cajasSeCruzan(cajas.get(fa), cajas.get(fb))) continue;
      const comun = turf.intersect(turf.featureCollection([fa, fb]));
      const m2 = comun ? turf.area(comun) : 0;
      maxSolapeM2 = Math.max(maxSolapeM2, m2);
      if (m2 > TOLERANCIA_SOLAPE_M2) error(`${desde}–${hasta}: ${etiqueta(fa)} y ${etiqueta(fb)} se solapan ${m2.toFixed(0)} m²`);
      if (fa.properties.pais === fb.properties.pais && turf.booleanIntersects(fa, fb)) {
        error(`${desde}–${hasta}: ${etiqueta(fa)} y ${etiqueta(fb)} son del mismo país y se tocan (costura sin fusionar)`);
      }
    }
  }

  // ---------- 5. Puntos de control ----------
  for (const pc of PUNTOS_DE_CONTROL) {
    const esperado = dueñoEn(pc.pieza, desde);
    const contienen = vigentes.filter((f) => turf.booleanPointInPolygon([pc.lon, pc.lat], f));
    if (!esperado && contienen.length) error(`${desde}–${hasta}: ${pc.nombre} no debería dibujarse y está en ${contienen.map(etiqueta).join(', ')}`);
    if (esperado && contienen.length !== 1) error(`${desde}–${hasta}: ${pc.nombre} está en ${contienen.length} polígonos (debería estar en 1, de ${esperado})`);
    if (esperado && contienen.length === 1 && contienen[0].properties.pais !== esperado) {
      error(`${desde}–${hasta}: ${pc.nombre} es ${contienen[0].properties.pais} y debería ser ${esperado}`);
    }
  }

  // ---------- 6. Área total por conjunto de piezas con dueño ----------
  const firma = Object.keys(PIEZAS).filter((p) => dueñoEn(p, desde)).join(',');
  const km2 = vigentes.reduce((s, f) => s + turf.area(f), 0) / 1e6;
  if (!areasPorFirma.has(firma)) areasPorFirma.set(firma, []);
  areasPorFirma.get(firma).push({ tramo: `${desde}–${hasta}`, km2 });
}

for (const [firma, lista] of areasPorFirma) {
  const min = Math.min(...lista.map((x) => x.km2)), max = Math.max(...lista.map((x) => x.km2));
  if (max - min > TOLERANCIA_AREA_TOTAL_KM2) {
    error(`El área total varía ${(max - min).toFixed(3)} km² entre tramos con las mismas piezas (${firma}): ${lista.map((x) => `${x.tramo}=${x.km2.toFixed(3)}`).join(', ')}`);
  }
}

// ---------- Informe ----------
console.log(`Archivo: ${RUTA}`);
console.log(`· ${features.length} polígonos, ${kb.toFixed(1)} KB, máx. ${maxDecimales} decimales`);
console.log(`· ${tramos.length} tramos revisados: ${tramos.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ')}`);
console.log(`· mayor área común entre dos polígonos: ${maxSolapeM2.toFixed(3)} m² (tolerancia ${TOLERANCIA_SOLAPE_M2} m²)`);
console.log(`· ${PUNTOS_DE_CONTROL.length} puntos de control: ${PUNTOS_DE_CONTROL.map((p) => p.nombre).join(', ')}`);
for (const [firma, lista] of areasPorFirma) {
  console.log(`· área total con piezas [${firma}]: ${lista[0].km2.toFixed(3)} km² en ${lista.length} tramo(s)`);
}

if (errores.length) {
  console.error(`\n✗ ${errores.length} error(es):`);
  for (const e of errores) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n✓ Validación correcta');
