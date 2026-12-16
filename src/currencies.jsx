const CURRENCIES = {
  EUR: { symbol: "€", locale: "it-IT", label: "Euro (€)" },
  USD: { symbol: "$", locale: "en-US", label: "US Dollar ($)" },
  GBP: { symbol: "£", locale: "en-GB", label: "British Pound (£)" },
  CNY: { symbol: "¥", locale: "zh-CN", label: "人民币 · Yuan (¥)" },
  RUB: { symbol: "₽", locale: "ru-RU", label: "Российский рубль (₽)" },
  MDL: { symbol: "lei", locale: "ro-MD", label: "Leu moldovenesc (lei)" },
  // Valute aggiunte: il nome (con il Paese, es. "peso messicano", "rupia indiana") viene dalla lingua dell'app
  JPY: { symbol: "¥", locale: "ja-JP-u-nu-latn" },
  CHF: { symbol: "CHF", locale: "de-CH-u-nu-latn" },
  CAD: { symbol: "C$", locale: "en-CA-u-nu-latn" },
  AUD: { symbol: "A$", locale: "en-AU-u-nu-latn" },
  INR: { symbol: "₹", locale: "en-IN-u-nu-latn" },
  RON: { symbol: "lei", locale: "ro-RO-u-nu-latn" },
  UAH: { symbol: "₴", locale: "uk-UA-u-nu-latn" },
  PLN: { symbol: "zł", locale: "pl-PL-u-nu-latn" },
  TRY: { symbol: "₺", locale: "tr-TR-u-nu-latn" },
  BRL: { symbol: "R$", locale: "pt-BR-u-nu-latn" },
  MXN: { symbol: "MX$", locale: "es-MX-u-nu-latn" },
  ALL: { symbol: "L", locale: "sq-AL-u-nu-latn" },
  AMD: { symbol: "֏", locale: "hy-AM-u-nu-latn" },
  ARS: { symbol: "AR$", locale: "es-AR-u-nu-latn" },
  AZN: { symbol: "₼", locale: "az-AZ-u-nu-latn" },
  BAM: { symbol: "KM", locale: "bs-BA-u-nu-latn" },
  BDT: { symbol: "৳", locale: "bn-BD-u-nu-latn" },
  BGN: { symbol: "лв", locale: "bg-BG-u-nu-latn" },
  BOB: { symbol: "Bs", locale: "es-BO-u-nu-latn" },
  BYN: { symbol: "Br", locale: "be-BY-u-nu-latn" },
  CLP: { symbol: "CLP$", locale: "es-CL-u-nu-latn" },
  COP: { symbol: "COL$", locale: "es-CO-u-nu-latn" },
  CRC: { symbol: "₡", locale: "es-CR-u-nu-latn" },
  CUP: { symbol: "CUP", locale: "es-CU-u-nu-latn" },
  CZK: { symbol: "Kč", locale: "cs-CZ-u-nu-latn" },
  DKK: { symbol: "kr", locale: "da-DK-u-nu-latn" },
  DOP: { symbol: "RD$", locale: "es-DO-u-nu-latn" },
  DZD: { symbol: "DA", locale: "en-GB-u-nu-latn" },
  EGP: { symbol: "E£", locale: "en-GB-u-nu-latn" },
  ETB: { symbol: "Br", locale: "en-GB-u-nu-latn" },
  GEL: { symbol: "₾", locale: "ka-GE-u-nu-latn" },
  GHS: { symbol: "GH₵", locale: "en-GH-u-nu-latn" },
  GTQ: { symbol: "Q", locale: "es-GT-u-nu-latn" },
  HKD: { symbol: "HK$", locale: "zh-HK-u-nu-latn" },
  HUF: { symbol: "Ft", locale: "hu-HU-u-nu-latn" },
  IDR: { symbol: "Rp", locale: "id-ID-u-nu-latn" },
  ILS: { symbol: "₪", locale: "en-GB-u-nu-latn" },
  ISK: { symbol: "kr", locale: "is-IS-u-nu-latn" },
  JOD: { symbol: "JD", locale: "en-GB-u-nu-latn" },
  KES: { symbol: "KSh", locale: "en-KE-u-nu-latn" },
  KGS: { symbol: "сом", locale: "ky-KG-u-nu-latn" },
  KRW: { symbol: "₩", locale: "ko-KR-u-nu-latn" },
  KWD: { symbol: "KD", locale: "en-GB-u-nu-latn" },
  KZT: { symbol: "₸", locale: "kk-KZ-u-nu-latn" },
  LKR: { symbol: "Rs", locale: "en-GB-u-nu-latn" },
  MAD: { symbol: "MAD", locale: "en-GB-u-nu-latn" },
  MKD: { symbol: "ден", locale: "mk-MK-u-nu-latn" },
  MUR: { symbol: "Rs", locale: "en-MU-u-nu-latn" },
  MYR: { symbol: "RM", locale: "ms-MY-u-nu-latn" },
  NGN: { symbol: "₦", locale: "en-NG-u-nu-latn" },
  NOK: { symbol: "kr", locale: "nb-NO-u-nu-latn" },
  NPR: { symbol: "Rs", locale: "en-GB-u-nu-latn" },
  NZD: { symbol: "NZ$", locale: "en-NZ-u-nu-latn" },
  PEN: { symbol: "S/", locale: "es-PE-u-nu-latn" },
  PHP: { symbol: "₱", locale: "fil-PH-u-nu-latn" },
  PKR: { symbol: "Rs", locale: "en-PK-u-nu-latn" },
  PYG: { symbol: "₲", locale: "es-PY-u-nu-latn" },
  QAR: { symbol: "QR", locale: "en-GB-u-nu-latn" },
  RSD: { symbol: "дин", locale: "sr-RS-u-nu-latn" },
  SAR: { symbol: "SR", locale: "en-GB-u-nu-latn" },
  SCR: { symbol: "Rs", locale: "en-SC-u-nu-latn" },
  SEK: { symbol: "kr", locale: "sv-SE-u-nu-latn" },
  SGD: { symbol: "S$", locale: "en-SG-u-nu-latn" },
  THB: { symbol: "฿", locale: "th-TH-u-nu-latn" },
  TND: { symbol: "DT", locale: "en-GB-u-nu-latn" },
  TWD: { symbol: "NT$", locale: "zh-TW-u-nu-latn" },
  TZS: { symbol: "TSh", locale: "sw-TZ-u-nu-latn" },
  UGX: { symbol: "USh", locale: "en-UG-u-nu-latn" },
  UYU: { symbol: "$U", locale: "es-UY-u-nu-latn" },
  UZS: { symbol: "soʻm", locale: "uz-UZ-u-nu-latn" },
  VND: { symbol: "₫", locale: "vi-VN-u-nu-latn" },
  XAF: { symbol: "FCFA", locale: "fr-CM-u-nu-latn" },
  XOF: { symbol: "CFA", locale: "fr-SN-u-nu-latn" },
  ZAR: { symbol: "R", locale: "en-ZA-u-nu-latn" },
  AED: { symbol: "AED", locale: "en-GB-u-nu-latn" },
};
// Ordine nelle liste: prima le sei valute di sempre (nell'ordine di sempre), poi tutte le altre in ordine alfabetico nella lingua dell'app.
const CURRENCY_MAIN = ["EUR", "USD", "GBP", "CNY", "RUB", "MDL"];
function currencyDisplayName(code, lang) {
  const c = CURRENCIES[code];
  if (c && c.label) return c.label;
  try {
    const name = new Intl.DisplayNames([lang || "en"], { type: "currency" }).of(code);
    return name ? `${name} (${code})` : code;
  } catch { return code; }
}
function currencyGroups(lang) {
  const main = CURRENCY_MAIN.filter((k) => CURRENCIES[k]);
  const rest = Object.keys(CURRENCIES).filter((k) => !main.includes(k));
  let coll;
  try { coll = new Intl.Collator(lang || "en"); } catch { coll = new Intl.Collator("en"); }
  rest.sort((a, b) => coll.compare(currencyDisplayName(a, lang), currencyDisplayName(b, lang)));
  return { main, rest };
}
const currency = (n, code = "EUR") => {
  const c = CURRENCIES[code] || CURRENCIES.EUR;
  try {
    return new Intl.NumberFormat(c.locale, { style: "currency", currency: code }).format(n || 0);
  } catch {
    return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n || 0);
  }
};

export { CURRENCIES, CURRENCY_MAIN, currencyDisplayName, currencyGroups, currency };
