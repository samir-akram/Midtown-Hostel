/**
 * WhatsApp deep links, built in one place.
 *
 * Six components were assembling `https://wa.me/<digits>?text=<encoded>` by hand, each with
 * its own idea of how to strip the number. A wrong digit here sends a guest to a stranger,
 * so the digits are normalised once.
 */
export function buildWhatsAppUrl(number: string, text: string): string {
  const digits = (number || '').replace(/[^0-9]/g, '');
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}
