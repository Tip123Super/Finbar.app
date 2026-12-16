// Giorno di calendario LOCALE (YYYY-MM-DD). Non si usa toISOString(): è in UTC e nei fusi a est di Greenwich
// (Italia, Romania, Cina) dopo mezzanotte darebbe ancora "ieri".
const todayISO = () => localTodayISO();
// ---- Scadenze e debiti ----
// Una scadenza è un pagamento (o un incasso) da ricordare in una data. A differenza di una ricorrenza
// NON si registra da sola: quando l'utente tocca "Pagato" si registra la spesa e la scadenza avanza
// (o si chiude, se era l'ultima rata). Le date sono giorni di calendario "locali" in formato YYYY-MM-DD
// e i calcoli sono fatti in UTC puro, così il fuso orario non sposta mai il giorno di uno.
const pad2 = (n) => String(n).padStart(2, "0");
function localTodayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}
function isoParts(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}
function partsISO(y, m, d) {
  return `${String(y).padStart(4, "0")}-${pad2(m)}-${pad2(d)}`;
}
function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1..12
}
function isValidYMD(y, m, d) {
  return Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
function addDaysISO(iso, n) {
  const { y, m, d } = isoParts(iso);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return partsISO(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
function daysBetweenISO(a, b) {
  const pa = isoParts(a);
  const pb = isoParts(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000);
}

export { todayISO, pad2, localTodayISO, isoParts, partsISO, daysInMonth, isValidYMD, addDaysISO, daysBetweenISO };
