/**
 * Server text joins facts with a middle dot ("Ruta de muestra · Pendiente de validar").
 * The panel shows it as sentences: "Ruta de muestra. Pendiente de validar".
 * Form fields keep the stored text as it is.
 */
export function asSentences(text: string): string {
  return text
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase('es-MX') + part.slice(1))
    .join('. ');
}
