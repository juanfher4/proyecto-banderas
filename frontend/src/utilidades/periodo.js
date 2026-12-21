// ==========================================
// PERIODOS DE TIEMPO (banderas y fronteras)
// ==========================================
// Banderas y polígonos de fronteras usan el mismo formato de periodo:
// { inicio, fin }, con ambos extremos incluidos.

// Devuelve true si el año está dentro del periodo.
// Todo se convierte a número para que "1873" y 1873 se comparen igual.
export function estaVigente(año, periodo) {
  const a = Number(año);
  return a >= Number(periodo.inicio) && a <= Number(periodo.fin);
}
