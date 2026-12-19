export function localDate(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const d = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? d : null;
}
function addMonths(date, count) {
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(date.getUTCDate(), last));
  return first;
}
export function relationshipCount(start, today = localDate()) {
  const a = parseDay(start), b = parseDay(today);
  if (!a || !b || a > b) return null;
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (addMonths(a, months) > b) months--;
  const last = addMonths(a, months);
  const next = last.getTime() === b.getTime() && months > 0 ? last : addMonths(a, months + 1);
  const isAnniversary = months >= 12 && months % 12 === 0 && b.getTime() === last.getTime();
  const nextAnnual = isAnniversary ? last : addMonths(a, Math.max(12, (Math.floor(months / 12) + 1) * 12));
  return {
    nextAnniversary: nextAnnual.toISOString().slice(0, 10),
    daysToAnniversary: Math.round((nextAnnual - b) / 86400000),
    years: Math.floor(months / 12), months: months % 12,
    days: Math.round((b - last) / 86400000),
    totalDays: Math.round((b - a) / 86400000),
    nextDate: next.toISOString().slice(0, 10),
    daysToNext: Math.round((next - b) / 86400000),
  };
}
