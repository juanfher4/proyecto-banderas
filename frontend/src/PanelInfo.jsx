// ==========================================
// PANEL LATERAL DE INFORMACIÓN
// ==========================================
// Recibe el país seleccionado y la bandera vigente en el año actual.
// No guarda estado propio: si cambia el año, App le pasa la nueva bandera
// y el contenido se actualiza solo.

const estiloPanel = {
  position: 'absolute',
  top: '20px',
  right: '20px',
  // Termina por encima del deslizador inferior para no taparlo nunca
  bottom: '160px',
  width: 'min(360px, calc(100vw - 40px))',
  zIndex: 2,
  backgroundColor: '#1f2937',
  color: 'white',
  borderRadius: '12px',
  boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden'
};

const estiloCabecera = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '16px 20px',
  borderBottom: '1px solid #374151'
};

const estiloBotonCerrar = {
  background: 'none',
  border: 'none',
  color: '#9ca3af',
  fontSize: '28px',
  lineHeight: 1,
  cursor: 'pointer',
  padding: '0 4px'
};

// Zona con scroll interno, por si la explicación es larga o la pantalla pequeña
const estiloContenido = {
  padding: '20px',
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: '12px'
};

const estiloImagen = {
  width: '100%',
  height: 'auto',
  borderRadius: '4px',
  boxShadow: '0 2px 5px rgba(0,0,0,0.5)',
  backgroundColor: '#111827'
};

export default function PanelInfo({ pais, bandera, año, onCerrar }) {
  return (
    <aside style={estiloPanel} aria-label={`Información sobre ${pais.nombre}`}>

      <div style={estiloCabecera}>
        {/* Color fijo: la regla global h2 de index.css lo pondría casi negro con tema claro */}
        <h2 style={{ margin: 0, fontSize: '22px', color: 'white' }}>{pais.nombre}</h2>
        <button
          type="button"
          onClick={onCerrar}
          style={estiloBotonCerrar}
          aria-label="Cerrar panel"
          title="Cerrar (Esc)"
        >
          ×
        </button>
      </div>

      <div style={estiloContenido}>
        {bandera ? (
          <>
            <img
              src={bandera.icono}
              alt={`Bandera de ${pais.nombre} (${bandera.inicio}–${bandera.fin})`}
              style={estiloImagen}
            />

            <p style={{ margin: 0, color: '#9ca3af', fontSize: '14px', fontWeight: 600 }}>
              {bandera.inicio} – {bandera.fin}
            </p>

            <h3 style={{ margin: 0, fontSize: '18px' }}>{bandera.descripcion}</h3>

            {bandera.explicacion && (
              <p style={{ margin: 0, lineHeight: 1.6, color: '#d1d5db' }}>
                {bandera.explicacion}
              </p>
            )}
          </>
        ) : (
          // El usuario ha movido el deslizador a un año sin bandera registrada
          <p style={{ margin: 0, color: '#fbbf24', lineHeight: 1.6 }}>
            No hay ninguna bandera registrada para {pais.nombre} en el año {año}.
          </p>
        )}
      </div>

    </aside>
  );
}
