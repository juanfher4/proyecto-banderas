// ==========================================
// FRONTERAS · 1. DESCARGAR FUENTES
// ==========================================
// Uso (desde frontend/): npm run fronteras:descargar
//
// Baja los datos originales a datos-fuente/ (en la raíz del proyecto, ignorado por Git)
// y anota en datos-fuente/descargas.json la URL, la fecha y el tamaño de cada archivo.
//
// Fuentes:
//  - Natural Earth 1:10m, admin_0_countries (dominio público).
//    https://www.naturalearthdata.com/  ·  copia GeoJSON del repositorio nvkelso/natural-earth-vector
//  - OpenStreetMap vía Overpass API: límites municipales de Olivenza y Táliga (admin_level=8).
//    © OpenStreetMap contributors, licencia ODbL 1.0 (https://www.openstreetmap.org/copyright).
//    El territorio cedido a España en 1801 coincide con los actuales municipios de Olivenza y
//    Táliga (Táliga se segregó de Olivenza en 1850).

import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { DIR_FUENTES, rutaFuente } from './rutas.mjs';

// Identificación genérica, como piden las normas de uso de Overpass
const USER_AGENT = 'proyecto-banderas-fronteras/1.0 (script de datos educativo)';

const NATURAL_EARTH_URL =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const OVERPASS_CONSULTA = `
[out:json][timeout:90];
area["ISO3166-1"="ES"]["admin_level"="2"]->.espana;
rel(area.espana)["boundary"="administrative"]["admin_level"="8"]["name"~"^(Olivenza|Táliga)$"];
out geom;
`;

async function descargar(nombre, url, opciones = {}) {
  const destino = rutaFuente(nombre);
  if (existsSync(destino) && !process.argv.includes('--forzar')) {
    console.log(`· ${nombre}: ya existe (usa --forzar para volver a bajarlo)`);
    return null;
  }
  console.log(`↓ ${nombre} …`);
  const respuesta = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, ...opciones });
  if (!respuesta.ok) throw new Error(`${nombre}: HTTP ${respuesta.status} ${respuesta.statusText}`);
  const datos = Buffer.from(await respuesta.arrayBuffer());
  await writeFile(destino, datos);
  console.log(`  ${(datos.length / 1024 / 1024).toFixed(2)} MB`);
  return { archivo: nombre, url, fecha: new Date().toISOString(), bytes: datos.length };
}

await mkdir(DIR_FUENTES, { recursive: true });

const registros = [];
registros.push(await descargar('ne_10m_admin_0_countries.geojson', NATURAL_EARTH_URL));
registros.push(
  await descargar('osm_olivenza_taliga.json', OVERPASS_URL, {
    method: 'POST',
    body: new URLSearchParams({ data: OVERPASS_CONSULTA })
  })
);

// Comprobación mínima de Overpass: deben llegar exactamente Olivenza y Táliga
const osm = JSON.parse(await readFile(rutaFuente('osm_olivenza_taliga.json'), 'utf8'));
const nombres = osm.elements.filter((e) => e.type === 'relation').map((e) => e.tags?.name).sort();
if (nombres.join('|') !== 'Olivenza|Táliga') {
  throw new Error(`Overpass devolvió ${JSON.stringify(nombres)}; se esperaban Olivenza y Táliga`);
}
console.log('✓ Overpass: relaciones', nombres.join(' y '));

// Registro de descargas (se conserva lo anterior de los archivos que no se han vuelto a bajar)
const rutaRegistro = rutaFuente('descargas.json');
const anterior = existsSync(rutaRegistro) ? JSON.parse(await readFile(rutaRegistro, 'utf8')) : [];
const nuevos = registros.filter(Boolean);
const combinado = [
  ...anterior.filter((r) => !nuevos.some((n) => n.archivo === r.archivo)),
  ...nuevos
];
await writeFile(rutaRegistro, JSON.stringify(combinado, null, 2) + '\n');
console.log(`✓ Registro en ${rutaRegistro}`);
