// Format a compact date as YYYY-MM-DD while allowing backspace over separators.
export function formatDateInput(raw, previous = '') {
  if (previous.endsWith('-') && raw === previous.slice(0, -1)) {
    raw = raw.slice(0, -1);
  }
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length < 4) return digits;
  if (digits.length < 6) return digits.slice(0, 4) + '-' + digits.slice(4);
  return digits.slice(0, 4) + '-' + digits.slice(4, 6) + '-' + digits.slice(6);
}
