import { useState, useEffect } from 'react';
import Map, { Marker } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import paises from './paises.json';
import PanelInfo from './PanelInfo';
import CapaFronteras from './CapaFronteras';
import { estaVigente } from './utilidades/periodo';

// El token se lee del archivo .env (VITE_MAPBOX_TOKEN), que no se sube al repositorio.
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

// ==========================================
// 1. LÓGICA (Funciones independientes)
// ==========================================

// Devuelve la bandera (objeto completo) vigente en ese año, o null si no hay ninguna.
function obtenerBandera(pais, añoActual) {
  return pais.banderas.find((bandera) => estaVigente(añoActual, bandera)) ?? null;
}


// ==========================================
// 2. DISEÑO (Estilos separados del HTML)
// ==========================================

const estiloPantallaCompleta = { 
  width: '100vw', 
  height: '100vh', 
  position: 'relative' 
};

const estiloFiltroFlotante = {
  // Abajo y centrado, para dejar libre el lateral derecho (panel de información)
  position: 'absolute',
  bottom: '30px',
  left: '50%',
  transform: 'translateX(-50%)',
  zIndex: 1,
  backgroundColor: '#1f2937', 
  color: 'white', 
  padding: '24px', 
  borderRadius: '12px', 
  boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px'
};


// ==========================================
// 3. COMPONENTE PRINCIPAL (La Aplicación)
// ==========================================

export default function App() {

  // ESTADO 1: Memoria del año
  const [año, setAño] = useState(2026);

  // ESTADO 2: Memoria de la cámara del mapa (dónde miramos y qué zoom tenemos)
  const [camara, setCamara] = useState({
    longitude: -3.7038,
    latitude: 40.4168,
    zoom: 4
  });

  // ESTADO 3: Solo el id del país seleccionado (no la bandera).
  // La bandera se calcula en cada render a partir del año, así que si se mueve
  // el deslizador con el panel abierto, el contenido se actualiza solo.
  const [paisSeleccionadoId, setPaisSeleccionadoId] = useState(null);

  // ESTADO 4: id de la primera capa de etiquetas del estilo base (se conoce al cargar el mapa).
  // Las fronteras se insertan justo debajo, para que los nombres se sigan leyendo.
  const [capaEtiquetas, setCapaEtiquetas] = useState(null);

  const manejarCargaDelMapa = (evento) => {
    const primeraEtiqueta = evento.target.getStyle().layers.find((capa) => capa.type === 'symbol');
    setCapaEtiquetas(primeraEtiqueta?.id ?? null);
  };

  const manejarCambioDeAño = (evento) => {
    setAño(Number(evento.target.value));
  };

  const cerrarPanel = () => setPaisSeleccionadoId(null);

  // ESTADO 5: cursor del mapa ('pointer' solo sobre países del catálogo)
  const [cursor, setCursor] = useState('');

  // Devuelve el id del país del polígono bajo el ratón, solo si está en paises.json
  // (el agua o territorios fuera del catálogo, como GBR, devuelven null).
  const paisDelEvento = (evento) => {
    const paisId = evento.features?.[0]?.properties?.pais;
    return paises.some((pais) => pais.id === paisId) ? paisId : null;
  };

  // Clic en el mapa: si es un país del catálogo se abre (o cambia) el panel,
  // aunque ese año no tenga bandera; en cualquier otro sitio se cierra.
  const manejarClicEnMapa = (evento) => {
    const paisId = paisDelEvento(evento);
    if (paisId) setPaisSeleccionadoId(paisId);
    else cerrarPanel();
  };

  // onMouseMove (y no solo onMouseEnter): al pasar directamente de un país a otro,
  // o a GBR o al agua, el cursor se recalcula en cada movimiento.
  const manejarMovimientoRaton = (evento) => {
    setCursor(paisDelEvento(evento) ? 'pointer' : '');
  };

  // Cerrar el panel con la tecla Escape
  useEffect(() => {
    if (!paisSeleccionadoId) return;

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') setPaisSeleccionadoId(null);
    };

    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [paisSeleccionadoId]);

  // Datos derivados del panel (se recalculan al cambiar el año)
  const paisSeleccionado = paises.find((pais) => pais.id === paisSeleccionadoId) ?? null;
  const banderaSeleccionada = paisSeleccionado ? obtenerBandera(paisSeleccionado, año) : null;

  // --- LÓGICA DEL TAMAÑO DE LA BANDERA ---
  // Si el zoom es menor a 2.5, el tamaño es 0 (desaparece).
  // Si es mayor, multiplicamos el zoom por 10 (ej. zoom 4 = 40px).
  const tamañoBandera = camara.zoom < 2.5 ? 0 : camara.zoom * 10;
  
  return (
    <div style={estiloPantallaCompleta}>
      
      {/* --- SECCIÓN A: INTERFAZ DE USUARIO --- */}
      <div style={estiloFiltroFlotante}>
        <h3 style={{ margin: 0, textAlign: 'center' }}>
          Año: {año}
        </h3>
        
        <input 
          type="range" 
          min="1700"
          max="2026" 
          value={año} 
          onChange={manejarCambioDeAño}
          style={{ width: '250px', cursor: 'pointer' }}
        />
      </div>

      {/* --- SECCIÓN B: PANEL LATERAL DE INFORMACIÓN --- */}
      {paisSeleccionado && (
        <PanelInfo
          pais={paisSeleccionado}
          bandera={banderaSeleccionada}
          año={año}
          onCerrar={cerrarPanel}
        />
      )}


      {/* EL MAPA BASE */}
      <Map
        // Le pasamos los datos de la cámara actual
        {...camara}
        // Cada vez que mueves o haces zoom, actualizamos la memoria de la cámara
        onMove={(evento) => setCamara(evento.viewState)}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        mapboxAccessToken={MAPBOX_TOKEN}
        // Solo la capa de relleno de las fronteras responde a clics y al ratón
        interactiveLayerIds={['fronteras-relleno']}
        onClick={manejarClicEnMapa}
        onMouseMove={manejarMovimientoRaton}
        onMouseLeave={() => setCursor('')}
        cursor={cursor}
        onLoad={manejarCargaDelMapa}
      >

        {/* --- SECCIÓN B2: FRONTERAS (debajo de las etiquetas del mapa base) --- */}
        {capaEtiquetas && (
          <CapaFronteras año={año} paisSeleccionadoId={paisSeleccionadoId} beforeId={capaEtiquetas} />
        )}

        {/* --- SECCIÓN C: LAS BANDERAS (Marcadores) --- */}
        {paises.map((pais) => {
          
          // Sacamos la bandera vigente antes de dibujarla
          const bandera = obtenerBandera(pais, año);
          const estaSeleccionado = pais.id === paisSeleccionadoId;

          return (
            <Marker 
              key={pais.id} 
              longitude={pais.coordenadas[0]} 
              latitude={pais.coordenadas[1]}
              onClick={(evento) => {
                // Sin esto, el clic llegaría también al mapa y cerraría el panel al instante.
                // Hay que pararlo en el evento nativo (originalEvent): el de React llega tarde.
                evento.originalEvent.stopPropagation();
                if (bandera) setPaisSeleccionadoId(pais.id);
              }}
            >
              {/* Si hay bandera para este año, dibujamos la etiqueta <img> */}
              {bandera && (
                <img 
                  src={bandera.icono} 
                  alt={`Bandera de ${pais.nombre}`}
                  style={{ 
                    width: `${tamañoBandera}px`, // El ancho es dinámico
                    height: 'auto', // La altura se ajusta sola para no deformarse
                    opacity: tamañoBandera === 0 ? 0 : 1,
                    transition: 'all 0.1s ease-out',
                    cursor: 'pointer',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.5)', // Una sombrita para que destaque en el mapa
                    borderRadius: '2px', // Bordes levísimamente redondeados
                    outline: estaSeleccionado ? '2px solid #fbbf24' : 'none', // Resalta la bandera abierta en el panel
                    outlineOffset: '2px'
                  }}
                />
              )}
            </Marker>
          );
        })}

      </Map>

    </div>
  );
}
