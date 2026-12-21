# Mapa Histórico Interactivo de Banderas

> **Documentación de proyecto** — Especificación técnica, arquitectura, requisitos funcionales y cronología de datos (1700 – 2026)
>
> _Convertido desde `Resumen del Proyecto - Mapa Histórico de Banderas.pdf`._

---

## 1. Visión General y Stack Tecnológico

El objetivo es desarrollar una aplicación web educativa *full-stack* que muestre banderas y fronteras históricas sobre un mapa interactivo, filtradas dinámicamente por año mediante una barra temporal.

| Capa | Tecnología | Estado / Notas |
|---|---|---|
| **Frontend** | React + Vite (con ESLint) | Inicializado en `frontend/`. Base funcional operativa. |
| **Motor de Mapa** | Mapbox GL JS + `react-map-gl` | Fijado en `mapbox-gl@3.1.2` y `react-map-gl@7.1.7` por compatibilidad con Vite. |
| **Estilos** | CSS global limpio / Tailwind CSS (futuro) | `src/index.css` sin márgenes ni scroll; `App.css` eliminado. |
| **Animaciones** | Framer Motion (futuro) | Planificado para transiciones y paneles de información. |
| **Backend y Datos** | FastAPI (Python) + MongoDB Atlas (futuro) | En la fase actual se utiliza el archivo local `src/paises.json`. |

## 2. Requisitos Funcionales de la Web

- **Diseño responsive a pantalla completa:** El mapa ocupa el 100% del ancho y alto de la ventana sin espacios negros ni barras de desplazamiento.
- **Filtro temporal (1700 – 2026):** Un control deslizante (`<input type="range">`) vinculado al estado de React (`año`). El límite mínimo pasa de 1500 a **1700** y el máximo se sitúa en **2026**.
- **Fronteras históricas dinámicas:** Las fronteras de los países cambian automáticamente conforme se mueve la barra del año, mediante capas de polígonos GeoJSON en Mapbox filtradas por fecha.
- **Escalado dinámico con el zoom:** El tamaño de cada bandera depende del nivel de zoom de la cámara (`camara.zoom < 2.5 ? 0 : camara.zoom * 10`), encogiéndose hasta desaparecer al alejar el mapa con una transición suave.
- **Banderas reales en formato SVG:** Las imágenes se almacenan en `public/banderas/` y se renderizan con etiquetas `<img>` dentro del componente `<Marker>` de Mapbox.
- **Posición centrada y aparición/desaparición:** Cada bandera se coloca en el centro geográfico de su territorio histórico correspondiente y aparece o desaparece del mapa si el país no existía en el año seleccionado.
- **Panel lateral de información:** Al hacer clic sobre una bandera, se abre un panel en el lado derecho de la pantalla con la explicación histórica de por qué está esa bandera en esa época.

> **Nota de diseño de interfaz:** Dado que el panel de información se abrirá en el lado derecho de la pantalla, conviene reubicar la barra deslizante del año en la parte inferior centrada o en la izquierda para evitar que ambos elementos se solapen.

## 3. Estructura de Datos (`src/paises.json`)

Cada país se define con sus coordenadas en formato `[longitud, latitud]` (requerido por Mapbox) y un arreglo de banderas con años numéricos exactos (`inicio` y `fin`) para permitir el filtrado por rango.

Cada bandera tiene un título corto (`descripcion`) y un texto más largo (`explicacion`) con el contexto histórico que se muestra en el panel lateral.

Cada país tiene además un `color` (hexadecimal) que se usa para rellenar sus polígonos de fronteras en el mapa.

```json
[
  {
    "id": "ESP",
    "nombre": "España",
    "coordenadas": [-3.7038, 40.4168],
    "color": "#f87171",
    "banderas": [
      {
        "inicio": 1981,
        "fin": 2026,
        "icono": "/banderas/esp_actual.svg",
        "descripcion": "Bandera Constitucional actual",
        "explicacion": "La Constitución de 1978 fijó en su artículo 4 la bandera..."
      }
    ]
  }
]
```

### Fronteras (`public/fronteras/*.geojson`)

Los polígonos de fronteras van en archivos GeoJSON dentro de `public/fronteras/`, que el navegador descarga aparte (no se meten en el bundle). Cada polígono guarda solo el país y su periodo de validez, como números:

```json
{ "type": "Feature",
  "properties": { "pais": "ESP", "inicio": 1700, "fin": 2026 },
  "geometry": { "type": "MultiPolygon", "coordinates": [] } }
```

- `pais` enlaza con el `id` de `paises.json`; el nombre, el color y las banderas salen de ahí, no se repiten en el GeoJSON.
- `inicio` y `fin` son inclusivos, igual que en las banderas. La comparación está en `src/utilidades/periodo.js` (`estaVigente`), compartida por banderas y fronteras.
- Los periodos de las fronteras son independientes de los de las banderas (cambian en fechas distintas).
- `src/CapaFronteras.jsx` dibuja una capa de relleno (`fronteras-relleno`, opacidad 0,2, color por país) y otra de contorno (`fronteras-contorno`). Se insertan debajo de la primera capa de etiquetas del estilo `dark-v11` (`beforeId`), para que los nombres del mapa se sigan leyendo.
- `iberia.geojson` (unos 132 KB, 17 polígonos) se genera con los scripts de `frontend/scripts/fronteras/` (ver «Generación de fronteras» más abajo). No se edita a mano.
- Las dos capas llevan el filtro `['all', ['<=', ['get','inicio'], año], ['>=', ['get','fin'], año]]`, así que al mover el deslizador solo cambia el filtro (no se vuelve a descargar nada).
- Interacción (fase 3): el `<Map>` usa `interactiveLayerIds={['fronteras-relleno']}`. Un clic en un polígono de un país de `paises.json` abre (o cambia) el panel, aunque ese año no tenga bandera; un clic en el agua o en un territorio fuera del catálogo (como GBR) lo cierra. El cursor se recalcula con `onMouseMove` y solo es de mano sobre países del catálogo. Una tercera capa, `fronteras-resaltado` (`#fbbf24`, 2,5 px), dibuja el borde del país abierto filtrando por país y año a la vez. El clic en las banderas sigue parando la propagación, así que no llega al mapa.
- Los códigos que no están en `paises.json` (GBR, FRA, AND) salen en el gris de reserva y no son clicables.

### Generación de fronteras (fase 4)

**Cómo regenerar** (desde `frontend/`):

```bash
npm run fronteras:descargar   # baja las fuentes a datos-fuente/ (raíz del proyecto, ignorado por Git)
npm run fronteras:generar     # crea public/fronteras/iberia.geojson
npm run fronteras:validar     # comprueba el archivo final
```

`fronteras:descargar` no vuelve a bajar lo que ya existe (usa `-- --forzar` para repetirlo) y anota URL, fecha y tamaño en `datos-fuente/descargas.json`.

**Fuentes y licencias**

| Dato | Fuente | Licencia |
|---|---|---|
| España, Portugal, Gibraltar, Andorra, Ceuta, Melilla, islas | [Natural Earth](https://www.naturalearthdata.com/) 1:10m `admin_0_countries` (copia GeoJSON de `nvkelso/natural-earth-vector`) | Dominio público |
| Olivenza + Táliga | Límites municipales de [OpenStreetMap](https://www.openstreetmap.org/) (relaciones 345593 y 340013, `admin_level=8`) vía Overpass API | **ODbL 1.0** — © OpenStreetMap contributors |

- **Atribución ODbL:** `iberia.geojson` contiene datos derivados de OpenStreetMap, así que ese archivo queda bajo ODbL y hay que citar «© OpenStreetMap contributors».
- **Recordatorio para publicar la web:** antes de publicarla, mostrar esa atribución en el propio mapa, por ejemplo con `customAttribution="© OpenStreetMap contributors (fronteras de Olivenza)"` en el `<Map>`, además de la de Mapbox.

**Tabla de piezas** (`frontend/scripts/fronteras/piezas.mjs`, la única parte que se edita a mano)

| Pieza | Dueños (años inclusivos; el año del cambio es del nuevo dueño) |
|---|---|
| `espana` (península, Baleares sin Menorca, Canarias, Ceuta, Melilla, peñones, Perejil) | ESP 1700–2026 |
| `olivenza` (Olivenza + Táliga) | PRT 1700–1800 · ESP 1801–2026 (Tratado de Badajoz) |
| `gibraltar` | ESP 1700–1712 · GBR 1713–2026 |
| `menorca` | ESP 1700–1707 · GBR 1708–1755 · FRA 1756–1762 · GBR 1763–1781 · ESP 1782–1797 · GBR 1798–1801 · ESP 1802–2026 |
| `chafarinas` | ESP 1848–2026 (antes no se dibujan) |
| `portugal` (continente, Azores, Madeira) | PRT 1700–2026 |
| `andorra` | AND 1700–2026 (gris, lista para la fase 5) |

**Criterio de fechas**
- **Gibraltar** usa la fecha del **tratado**: Utrecht, 1713. La ocupación anglo-holandesa fue en 1704.
- **Menorca** usa las fechas de **ocupación efectiva**, que no siempre coinciden con los tratados:
  - Británica en 1708; la cesión fue en Utrecht, 1713.
  - Francesa en 1756.
  - Devuelta a Gran Bretaña en 1763 (París).
  - Reconquistada por España en 1782; Versalles es de 1783.
  - Británica otra vez en 1798.
  - Española desde 1802 (Amiens).

**Simplificaciones documentadas**
- **Ceuta y Melilla** se dibujan con sus límites actuales en todo 1700–2026; ambos se ampliaron después de 1860.
- **Peñón de Vélez de la Gomera** (español desde 1564) y **Peñón de Alhucemas** (desde 1673): españoles en todo el periodo.
- **Isla de Perejil** se deja con España, como en Natural Earth, aunque su soberanía está en disputa.
- **Ajuste de Olivenza:** la frontera del Guadiana de Natural Earth 1:10m está generalizada y queda entre 0,6 y 2,5 km al oeste del límite municipal real (OSM). A Olivenza se le añade la parte de España que está a menos de 3 km a la vez de Olivenza y de Portugal (`AJUSTE_OLIVENZA_KM` en `generar.mjs`). Así la pieza llega a la frontera y en 1700–1800 se fusiona con Portugal sin dejar una franja española en medio. La pieza pasa de 463,6 km² (OSM) a 526,6 km².
- **Gibraltar** en Natural Earth 1:10m es un contorno de solo 7 vértices (unos 3 km²).

**Cómo funciona `generar.mjs`**
1. **Recorte.** Recorta las piezas con mapshaper: Olivenza es la España de Natural Earth ∩ la zona de Olivenza, y `espana` es la España de Natural Earth menos esa zona. Separa Menorca y Chafarinas por su posición. Las piezas nunca se solapan.
2. **Simplificación.** Simplifica todas las piezas juntas (60 % de los vértices, `keep-shapes`) para que los bordes compartidos se simplifiquen igual a ambos lados y no se pierdan islas pequeñas.
3. **Agrupación.** Para cada país y año, agrupa en bloques conectados las partes que posee y fusiona cada bloque (`dissolve`). Los años consecutivos con el mismo bloque se unen en un solo periodo. Por eso las islas salen una sola vez (1700–2026) y solo se versiona lo que cambia:
   - ESP península: 1700–1712, 1713–1800 y 1801–2026.
   - PRT continente: 1700–1800 y 1801–2026.
   - Menorca: un polígono por cada tramo de dueño.

   Al seleccionar un país no aparecen líneas internas.
4. **Salida.** Redondea a 4 decimales (unos 10 m) y escribe `{ pais, inicio, fin }` numéricos.

**Qué comprueba `validar.mjs`** (sobre el archivo final ya redondeado; con `-- otra/ruta.geojson` valida otro archivo)
- Peso menor de 200 KB, solo las propiedades `pais`/`inicio`/`fin`, fechas enteras y como mucho 4 decimales.
- Área positiva de cada polígono.
- En cada tramo de años: ningún par de polígonos se solapa (tolerancia de 1 m²) y dos polígonos del mismo país no se tocan (costura sin fusionar).
- 16 puntos de control (Madrid, Évora, Olivenza, Táliga, Gibraltar, Menorca, Mallorca, Ibiza, Tenerife, El Hierro, Ceuta, Melilla, Chafarinas, Madeira, São Miguel y Andorra): cada año caen en un solo polígono, del dueño que marca la tabla.
- El área total solo cambia cuando cambia el conjunto de piezas con dueño (tolerancia de 0,01 km²), lo que detecta huecos.

### Problemas conocidos

- **Niebla de mapbox-gl 3.1.2 (revisar después de la fase 4).**
  - **Qué se ve:** al recargar la página, la consola muestra a veces, una vez por bandera, `Uncaught TypeError: Cannot read properties of undefined (reading 'get')`.
  - **Causa:** al cargar el estilo `dark-v11`, `_createFog()` crea la niebla sin calcular sus `properties`, que solo se rellenan en el siguiente fotograma (`fog.recalculate`). Si antes salta el temporizador de 60 ms de un `Marker` (`_evaluateOpacity` → `_queryFogOpacity` → getter `fog.state`), falla. El getter `state` no comprueba `this.properties`, a diferencia de `getOpacity()`.
  - **Qué no es:** no es código del proyecto, ni StrictMode, ni react-map-gl.
  - **Efecto:** ninguno visible.
  - **Pendiente:** comprobar si una versión posterior de mapbox-gl lo corrige y si es compatible con Vite 8. Mientras tanto, no quitar la niebla ni actualizar dependencias.

## 4. Cronología Histórica de Banderas

### España (`ESP` — coordenadas: `[-3.7038, 40.4168]`)

| Periodo | Archivo SVG | Descripción histórica |
|---|---|---|
| 1506* – 1784 | `/banderas/esp_borgona.svg` | Cruz de Borgoña (Imperio Español / Austrias). |
| 1785 – 1872 | `/banderas/esp_rojigualda_historica.svg` | Rojigualda original (Carlos III y monarquías posteriores). |
| 1873 – 1874 | `/banderas/esp_primera_republica.svg` | Primera República. |
| 1875 – 1930 | `/banderas/esp_rojigualda_historica.svg` | Rojigualda (Restauración borbónica y monarquía de Alfonso XIII). |
| 1931 – 1938 | `/banderas/esp_republica.svg` | Segunda República (rojo, amarillo y morado). |
| 1939 – 1976 | `/banderas/esp_franquista.svg` | Franquismo (Águila de San Juan). |
| 1977 – 1980 | `/banderas/esp_transicion.svg` | Transición (águila pasmada, alas más abiertas). |
| 1981 – 2026 | `/banderas/esp_actual.svg` | Bandera Constitucional actual. |

### Portugal (`PRT` — coordenadas: `[-8.2245, 39.3999]`)

| Periodo | Archivo SVG | Descripción histórica |
|---|---|---|
| 1500 – 1815* | `/banderas/por_monarquia_tradicional.svg` | Monarquía Tradicional (escudo real sobre fondo blanco). |
| 1816 – 1829 | `/banderas/por_reino_unido.svg` | Reino Unido de Portugal, Brasil y Algarve (esfera armilar). |
| 1830 – 1909 | `/banderas/por_monarquia_liberal.svg` | Monarquía Constitucional (bicolor azul y blanca). |
| 1910 – 2026 | `/banderas/por_republica.svg` | República Portuguesa (verde y roja actual). |

_\*Nota: Algunos registros iniciales empiezan antes de 1700, pero el deslizador arranca en 1700, así que las épocas vigentes en 1700 son la Cruz de Borgoña en España y la Monarquía Tradicional en Portugal. Se eliminó el Pendón de los Reyes Católicos (1500–1505) porque queda fuera del rango y su SVG pesaba 4,5 MB._

## 5. Próximos Pasos Pendientes

- [x] Actualizar el atributo `min` del deslizador temporal de `1500` a `1700` en `App.jsx` y reubicar el filtro (abajo centrado) para dejar libre el lateral derecho.
- [x] Fijar versiones exactas de `mapbox-gl` (3.1.2) y `react-map-gl` (7.1.7) en `package.json`.
- [x] Mover el token de Mapbox a `frontend/.env` (`VITE_MAPBOX_TOKEN`, excluido en `.gitignore`; plantilla en `.env.example`).
- [ ] Añadir los SVG de Portugal (`por_*.svg`) en `public/banderas/`.
- [ ] Añadir las capas GeoJSON de fronteras históricas en Mapbox y vincularlas al estado `año`.
  - [x] Fase 0: utilidad compartida `estaVigente` (`src/utilidades/periodo.js`).
  - [x] Fase 1: polígonos estáticos de España y Portugal (`public/fronteras/iberia.geojson`, `src/CapaFronteras.jsx`).
  - [x] Fase 2: filtro por año en las capas y casos de prueba (Olivenza 1801, Gibraltar 1713).
  - [x] Fase 3: clic en polígono abre el panel, borde amarillo del seleccionado y cursor de mano.
  - [x] Fase 4: geometría real de la Península Ibérica 1700–2026 (Natural Earth 1:10m + OSM para Olivenza), con scripts reproducibles `fronteras:descargar`, `fronteras:generar` y `fronteras:validar`; Menorca, Gibraltar, Ceuta, Melilla, Chafarinas y Andorra incluidas.
  - [ ] Fase 5: ampliar a más países europeos (verificar antes la licencia de historical-basemaps).
- [ ] Revisar el error de la niebla de mapbox-gl 3.1.2 (ver «Problemas conocidos»).
- [x] Implementar el panel lateral derecho con la explicación histórica al hacer clic en cada bandera (`src/PanelInfo.jsx`; campo `explicacion` añadido en `paises.json`; se cierra con `×`, `Escape` o clic en el mapa; se actualiza solo al mover el año).
- [ ] Continuar añadiendo países y sus imágenes `.svg` en `public/banderas/`.
- [ ] Instalar y configurar Tailwind CSS para estilizar el filtro flotante y las tarjetas informativas.
- [ ] Crear el backend con FastAPI + MongoDB para migrar los datos desde `src/paises.json` a la nube.
