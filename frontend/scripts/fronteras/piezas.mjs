// ==========================================
// FRONTERAS · TABLA DE PIEZAS (la única parte que se edita a mano)
// ==========================================
// Cada pieza es un trozo de territorio con su historial de dueños.
// - Los periodos son inclusivos y NO pueden pisarse: el año del cambio pertenece
//   al nuevo dueño (como en las banderas: Olivenza es ESP desde 1801).
// - Un año sin dueño significa que la pieza no se dibuja ese año.
// - Los códigos que no están en src/paises.json (GBR, FRA, AND…) salen en gris.
//
// Criterio de fechas (documentado en PROYECTO_BANDERAS_RESUMEN.md):
// - Gibraltar usa la fecha del TRATADO (Utrecht, 1713), aunque la ocupación
//   anglo-holandesa fue en 1704.
// - Menorca usa las fechas de OCUPACIÓN efectiva (1708, 1756, 1763, 1782, 1798, 1802),
//   que no siempre coinciden con los tratados (Utrecht 1713, París 1763, Versalles 1783,
//   Amiens 1802).
// - Ceuta, Melilla y los peñones se dibujan con sus límites actuales en todo el periodo
//   (los de Ceuta y Melilla se ampliaron tras 1860).

export const AÑO_MIN = 1700;
export const AÑO_MAX = 2026;

export const PIEZAS = {
  // España peninsular + Baleares (salvo Menorca) + Canarias + Ceuta, Melilla y peñones
  espana: [{ pais: 'ESP', inicio: 1700, fin: 2026 }],

  // Olivenza + Táliga (límites municipales de OpenStreetMap, recortados a la España de Natural Earth)
  olivenza: [
    { pais: 'PRT', inicio: 1700, fin: 1800 },
    { pais: 'ESP', inicio: 1801, fin: 2026 } // Tratado de Badajoz (1801)
  ],

  gibraltar: [
    { pais: 'ESP', inicio: 1700, fin: 1712 },
    { pais: 'GBR', inicio: 1713, fin: 2026 } // Tratado de Utrecht (1713); ocupada en 1704
  ],

  menorca: [
    { pais: 'ESP', inicio: 1700, fin: 1707 },
    { pais: 'GBR', inicio: 1708, fin: 1755 }, // ocupación británica 1708 (cesión en Utrecht, 1713)
    { pais: 'FRA', inicio: 1756, fin: 1762 }, // conquista francesa (Guerra de los Siete Años)
    { pais: 'GBR', inicio: 1763, fin: 1781 }, // devuelta a Gran Bretaña (Tratado de París, 1763)
    { pais: 'ESP', inicio: 1782, fin: 1797 }, // reconquista española 1782 (Versalles, 1783)
    { pais: 'GBR', inicio: 1798, fin: 1801 }, // ocupación británica 1798
    { pais: 'ESP', inicio: 1802, fin: 2026 } // Paz de Amiens (1802)
  ],

  // Islas Chafarinas: ocupadas por España en 1848; antes no se dibujan
  chafarinas: [{ pais: 'ESP', inicio: 1848, fin: 2026 }],

  // Portugal continental + Azores + Madeira (sin Olivenza)
  portugal: [{ pais: 'PRT', inicio: 1700, fin: 2026 }],

  andorra: [{ pais: 'AND', inicio: 1700, fin: 2026 }]
};

// Cómo se reconocen en Natural Earth las partes que se separan de "espana"
// (por el centro de su rectángulo envolvente, en grados).
export const PARTES_SEPARADAS_DE_ESPANA = {
  menorca: { oeste: 3.7, este: 4.5, sur: 39.7, norte: 40.2 },
  chafarinas: { oeste: -2.5, este: -2.38, sur: 35.15, norte: 35.21 }
};

// Puntos de control para validar.mjs: cada punto debe caer en un único polígono
// vigente cada año, y ese polígono debe ser del dueño que dice la tabla de arriba.
// (Elegidos dentro de la geometría ya simplificada.)
export const PUNTOS_DE_CONTROL = [
  { nombre: 'Madrid', pieza: 'espana', lon: -3.70, lat: 40.42 },
  { nombre: 'Évora', pieza: 'portugal', lon: -7.91, lat: 38.57 },
  { nombre: 'Olivenza', pieza: 'olivenza', lon: -7.10, lat: 38.68 },
  { nombre: 'Táliga', pieza: 'olivenza', lon: -7.02, lat: 38.53 },
  { nombre: 'Gibraltar', pieza: 'gibraltar', lon: -5.35, lat: 36.13 },
  { nombre: 'Menorca', pieza: 'menorca', lon: 4.10, lat: 39.95 },
  { nombre: 'Mallorca', pieza: 'espana', lon: 2.95, lat: 39.60 },
  { nombre: 'Ibiza', pieza: 'espana', lon: 1.40, lat: 38.98 },
  { nombre: 'Tenerife', pieza: 'espana', lon: -16.60, lat: 28.27 },
  { nombre: 'El Hierro', pieza: 'espana', lon: -18.00, lat: 27.75 },
  { nombre: 'Ceuta', pieza: 'espana', lon: -5.33, lat: 35.89 },
  { nombre: 'Melilla', pieza: 'espana', lon: -2.95, lat: 35.29 },
  { nombre: 'Chafarinas', pieza: 'chafarinas', lon: -2.4304, lat: 35.182 }, // una sola parte en Natural Earth (0,2 km² tras simplificar)
  { nombre: 'Madeira', pieza: 'portugal', lon: -16.95, lat: 32.75 },
  { nombre: 'São Miguel (Azores)', pieza: 'portugal', lon: -25.50, lat: 37.78 },
  { nombre: 'Andorra', pieza: 'andorra', lon: 1.55, lat: 42.55 }
];
