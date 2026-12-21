// Rutas compartidas por los scripts de fronteras
import path from 'node:path';

const DIR_SCRIPTS = import.meta.dirname;

// datos-fuente/ en la raíz del proyecto (PROYECTO_BANDERAS/), ignorado por Git
export const DIR_FUENTES = path.resolve(DIR_SCRIPTS, '../../../datos-fuente');

// Archivo final que carga el mapa
export const SALIDA_GEOJSON = path.resolve(DIR_SCRIPTS, '../../public/fronteras/iberia.geojson');

export const rutaFuente = (nombre) => path.join(DIR_FUENTES, nombre);
