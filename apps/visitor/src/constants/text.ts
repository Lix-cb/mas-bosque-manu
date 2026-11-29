/**
 * Some services return short summaries joined with a middle dot ("2 nuevos · 1 retirado").
 * The screens show them as ordinary Spanish lists instead.
 */
export function naturalList(parts: string[]): string {
  const items = parts.map((part) => part.trim()).filter(Boolean);
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

/** "2 nuevos · 1 retirado" → "2 nuevos y 1 retirado". */
export function fromDotted(summary: string): string {
  return naturalList(summary.split('·'));
}

/**
 * "Ruta de muestra · Pendiente de validar" → "Ruta de muestra. Pendiente de validar".
 * For server text drawn as a sentence (summaries, kit positions).
 */
export function asSentences(text: string): string {
  return dottedParts(text)
    .map((part) => part.charAt(0).toLocaleUpperCase('es-MX') + part.slice(1))
    .join('. ');
}

/** "Kit médico · Referencia local" → ["Kit médico", "Referencia local"]. */
export function dottedParts(summary: string): string[] {
  return summary
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean);
}
