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
- Prueba actual: `iberia.geojson` (unos 14 KB), recortado de Natural Earth 1:50m (dominio público), con España y Portugal de 1700 a 2026. A esa escala Natural Earth no incluye Ceuta ni Melilla (se retomarán en la fase 4).
- Las dos capas llevan el filtro `['all', ['<=', ['get','inicio'], año], ['>=', ['get','fin'], año]]`, así que al mover el deslizador solo cambia el filtro (no se vuelve a descargar nada).
- Interacción (fase 3): el `<Map>` usa `interactiveLayerIds={['fronteras-relleno']}`. Un clic en un polígono de un país de `paises.json` abre (o cambia) el panel, aunque ese año no tenga bandera; un clic en el agua o en un territorio fuera del catálogo (como GBR) lo cierra. El cursor se recalcula con `onMouseMove` y solo es de mano sobre países del catálogo. Una tercera capa, `fronteras-resaltado` (`#fbbf24`, 2,5 px), dibuja el borde del país abierto filtrando por país y año a la vez. El clic en las banderas sigue parando la propagación, así que no llega al mapa.
- Casos de prueba de la fase 2 (cuadrados aproximados, con una propiedad `nota` para identificarlos; la geometría real llegará en la fase 4):
  - **Olivenza:** PRT 1700–1800, ESP 1801–2026 (Tratado de Badajoz, 1801).
  - **Gibraltar:** ESP 1700–1712, GBR 1713–2026 (Tratado de Utrecht, 1713). GBR no está en `paises.json`, así que sale en el gris de reserva.
  - Para que nunca haya dos rellenos superpuestos, cada cuadrado es un hueco del polígono base de España, y sus propios polígonos tienen periodos que no se pisan.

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
  - [ ] Fase 4: datos reales con script de preparación (verificar antes la licencia de historical-basemaps).
- [x] Implementar el panel lateral derecho con la explicación histórica al hacer clic en cada bandera (`src/PanelInfo.jsx`; campo `explicacion` añadido en `paises.json`; se cierra con `×`, `Escape` o clic en el mapa; se actualiza solo al mover el año).
- [ ] Continuar añadiendo países y sus imágenes `.svg` en `public/banderas/`.
- [ ] Instalar y configurar Tailwind CSS para estilizar el filtro flotante y las tarjetas informativas.
- [ ] Crear el backend con FastAPI + MongoDB para migrar los datos desde `src/paises.json` a la nube.
