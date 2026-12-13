/**
 * Escapes text for an HTML document the app prints.
 *
 * @param value - Text that may contain markup characters.
 * @returns Text safe to place in HTML.
 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
