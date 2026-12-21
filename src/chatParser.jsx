import { T } from "./i18n.jsx";
import { todayISO, pad2, isoParts, partsISO, isValidYMD, addDaysISO } from "./dateUtils.jsx";

// ---- Scadenze: riconoscimento dei comandi in chat (7 lingue) ----
// Mesi in italiano, inglese, rumeno, russo, spagnolo e portoghese (testo già normalizzato: minuscolo, senza accenti; in russo "й" diventa "и").
const DUE_MONTH_SRC = [
  "gennaio|gen|january|jan|ianuarie|ian|январ[ьяюе]?|enero|ene|janeiro|janvier|janv",
  "febbraio|feb|february|februarie|феврал[ьяюе]?|febrero|fev|fevereiro|fevrier|fevr",
  "marzo|mar|march|martie|март[ае]?|marco|mars",
  "aprile|apr|april|aprilie|апрел[ьяюе]?|abril|abr|avril",
  "maggio|mag|may|mai|ма[яиюе]|mayo|maio",
  "giugno|giu|june|jun|iunie|iun|июн[ьяюе]?|junio|junho|juin",
  "luglio|lug|july|jul|iulie|iul|июл[ьяюе]?|julio|julho|juillet|juil",
  "agosto|ago|august|aug|август[ае]?|agosto|aout",
  "settembre|set|september|sept|sep|septembrie|сентябр[ьяюе]?|septiembre|setiembre|setembro|septembre|sept",
  "ottobre|ott|october|oct|octombrie|октябр[ьяюе]?|octubre|outubro|out|octobre|oct",
  "novembre|nov|november|noiembrie|ноябр[ьяюе]?|noviembre|novembro|novembre",
  "dicembre|dic|december|dec|decembrie|декабр[ьяюе]?|diciembre|dezembro|dez|decembre",
];
const DUE_MONTH_RES = DUE_MONTH_SRC.map((s) => new RegExp(`^(?:${s})$`));
function dueMonthOf(token) {
  const i = DUE_MONTH_RES.findIndex((re) => re.test(token));
  return i < 0 ? 0 : i + 1;
}
// Come normalizeText ma carattere per carattere, così la lunghezza non cambia e le posizioni trovate
// nel testo normalizzato valgono anche nel testo originale (da cui ritagliamo il nome della scadenza).
function normalizeSameLength(s) {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const n = s[i].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    out += n.length === 1 ? n : s[i];
  }
  return out;
}
const DUE_TRIGGER_RE = /(?<![a-zа-я])(?:ricordami|ricordati|promemoria|avvisami|remind\s+me|reminder|amintes[a-z]*[\s-]*mi|reamintes[a-z]*[\s-]*mi|memento|recuerdame|recordatorio|avisame|lembre[\s-]*me|me\s+lembre|lembrete|avise[\s-]*me|me\s+avise|rappell?e[sz]?[\s-]*moi|me\s+rappeler|rappel(?![a-z])|напомни(?:ть)?|напоминани[ея])(?![a-zа-я])|提醒|リマインド|リマインダー|忘れないように|思い出させて|याद\s*दिला|रिमाइंडर/;
const DUE_REPEAT_RES = [
  ["weekly", /ogni\s+settimana|every\s+week|weekly|in\s+fiecare\s+saptamana|каждую\s+неделю|каждая\s+неделя|cada\s+semana|todas\s+las\s+semanas|semanalmente|toda\s+semana|todas\s+as\s+semanas|chaque\s+semaine|toutes\s+les\s+semaines|hebdomadaire|हर\s+(?:हफ\u093c?्ते|सप्ताह)|साप्ताहिक|每周|每星期|毎週/],
  ["monthly", /ogni\s+mese|every\s+month|monthly|in\s+fiecare\s+luna|каждый\s+месяц|каждого\s+месяца|каждыи\s+месяц|cada\s+mes|todos\s+los\s+meses|mensualmente|todo\s+mes|todos\s+os\s+meses|mensalmente|chaque\s+mois|tous\s+les\s+mois|mensuel(?:le)?(?:ment)?|हर\s+(?:महीने|माह)|मासिक|每月|每个月|毎月/],
  ["yearly", /ogni\s+anno|every\s+year|yearly|annually|in\s+fiecare\s+an|каждый\s+год|каждого\s+года|каждыи\s+год|cada\s+ano|todos\s+los\s+anos|anualmente|todo\s+ano|todos\s+os\s+anos|chaque\s+annee|tous\s+les\s+ans|annuel(?:le)?(?:ment)?|हर\s+(?:साल|वर्ष)|वार्षिक|每年|毎年/],
];
const DUE_INCOME_RE = /(?<![a-zа-я])(?:incasso|incassare|incassero|riscuotere|ricevere|ricevo|mi\s+pagano|mi\s+devono|mi\s+arriva|stipendio|receive|get\s+paid|collect|income|salary|incasez|incasare|primesc|salariu|получить|получу|зарплат[а-я]*|поступлен[а-я]*|cobrar|cobro|recibir|recibo|me\s+pagan|me\s+deben|sueldo|nomina|salario|receber|recebo|me\s+pagam|me\s+devem|salaire|toucher|recevoir|encaisser|me\s+verse|me\s+doit|me\s+rembourse)(?![a-zа-я])|收到|收入|工资|收款|給料|もらう|もらえる|受け取|入金|収入|सैलरी|वेतन|तनख\u093c?्वाह|पगार|मिलेगा|मिलेंगे|मिलना|वसूल/;
const DUE_CURRENCY = "(?:€|eur(?:os|o)?|usd|dollar(?:s|[ie])?|dolar(?:es)?|reais|r\\$|pesos?|\\$|£|gbp|lei|ron|mdl|руб[а-я]*|₽|евро|元|块|塊|¥|欧元|欧|円|रुपये|रुपए|रुपया|रु|₹|francs?|chf)";

// Cerca la data nel testo normalizzato. Ritorna { iso, rolled, start, end } oppure null.
function dueFindDate(norm, todayISO) {
  const t = isoParts(todayISO);
  const yearOf = (s) => (!s ? null : s.length === 2 ? 2000 + parseInt(s, 10) : s.length === 4 ? parseInt(s, 10) : NaN);
  const resolve = (y, mo, d, start, end) => {
    let rolled = false;
    let year = y;
    if (year == null) {
      year = t.y;
      for (let k = 0; k < 5; k++) { // es. 29 febbraio: passa al primo anno in cui esiste
        if (isValidYMD(year, mo, d) && partsISO(year, mo, d) >= todayISO) break;
        year += 1;
        rolled = true;
      }
    }
    if (!isValidYMD(year, mo, d) || Number.isNaN(year)) return null;
    return { iso: partsISO(year, mo, d), rolled, start, end };
  };
  let m;
  // 1) 2026-11-23
  m = norm.match(/(?<![0-9])(20\d{2})-(\d{2})-(\d{2})(?![0-9])/);
  if (m) { const r = resolve(+m[1], +m[2], +m[3], m.index, m.index + m[0].length); if (r) return r; }
  // 2) cinese: 11月23日 / 2026年11月23日
  m = norm.match(/(?:(20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[日号號]?/);
  if (m) { const r = resolve(m[1] ? +m[1] : null, +m[2], +m[3], m.index, m.index + m[0].length); if (r) return r; }
  // 3) 23/11 oppure 23/11/2026 (giorno/mese; se il primo numero è ≤12 e il secondo >12, è mese/giorno)
  for (const x of norm.matchAll(/(?<![0-9/.])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![0-9/])/g)) {
    let a = +x[1];
    let b = +x[2];
    let day = a;
    let mon = b;
    if (a <= 12 && b > 12) { mon = a; day = b; }
    const y = yearOf(x[3]);
    if (Number.isNaN(y)) continue;
    const r = resolve(y, mon, day, x.index, x.index + x[0].length);
    if (r) return r;
  }
  // 4) 23.11.2026 / 23-11-26 (solo con l'anno, per non confondere un importo come 12.5 con una data)
  m = norm.match(/(?<![0-9.\-])(\d{1,2})[.\-](\d{1,2})[.\-](\d{4}|\d{2})(?![0-9])/);
  if (m) { const r = resolve(yearOf(m[3]), +m[2], +m[1], m.index, m.index + m[0].length); if (r) return r; }
  // 5) 23 novembre / 23 di novembre / 23rd of November / 23 ноября (+ anno)
  for (const x of norm.matchAll(/(?<![0-9])(\d{1,2})(?:º|°|st|nd|rd|th)?\s*(?:(?:di|of|de)\s+|d['’]\s*)?([a-zа-яё]{3,})(?:\s*,?\s*(20\d{2})(?![0-9]))?/g)) {
    const mon = dueMonthOf(x[2]);
    if (!mon) continue;
    const r = resolve(x[3] ? +x[3] : null, mon, +x[1], x.index, x.index + x[0].length);
    if (r) return r;
  }
  // 5b) hindi: 23 नवंबर / 23 नवंबर 2026 (il "को" dopo non serve)
  const HI_MONTHS = [[/^जनवरी$/, 1], [/^(?:फ\u093c?|\u095e)रवरी$/, 2], [/^मार्च$/, 3], [/^अप्रैल$|^अप्रेल$/, 4], [/^मई$/, 5], [/^जून$/, 6], [/^जुलाई$/, 7], [/^अगस्त$/, 8], [/^सित(?:ं|म्)बर$/, 9], [/^अक्(?:टू|तू)बर$/, 10], [/^नव(?:ं|म्)बर$/, 11], [/^दिस(?:ं|म्)बर$/, 12]];
  for (const x of norm.matchAll(/(?<![0-9])(\d{1,2})\s*(?:तारीख\s*)?([\u0900-\u0963\u0966-\u097f]{3,})(?:\s*,?\s*(20\d{2})(?![0-9]))?/g)) {
    const hm = HI_MONTHS.find(([re]) => re.test(x[2]));
    if (!hm) continue;
    const r = resolve(x[3] ? +x[3] : null, hm[1], +x[1], x.index, x.index + x[0].length);
    if (r) return r;
  }
  // 6) November 23 / Nov 23rd, 2026
  for (const x of norm.matchAll(/(?<![a-zа-яё])([a-zа-яё]{3,})\s*(\d{1,2})(?:st|nd|rd|th)?(?![0-9a-zа-яё])(?:\s*,?\s*(20\d{2})(?![0-9]))?/g)) {
    const mon = dueMonthOf(x[1]);
    if (!mon) continue;
    const r = resolve(x[3] ? +x[3] : null, mon, +x[2], x.index, x.index + x[0].length);
    if (r) return r;
  }
  // 7) relative: dopodomani / domani / oggi / tra N giorni (anche nelle altre lingue)
  const rel = (re, days) => {
    const x = norm.match(re);
    return x ? { iso: addDaysISO(todayISO, days), rolled: false, start: x.index, end: x.index + x[0].length } : null;
  };
  m = norm.match(/(?<![a-zа-я])(?:tra|fra|in|peste|через|en|dentro\s+de|em|daqui\s+a|dans)\s+(\d{1,3})\s*(?:giorni|giorno|days?|zile|zi|дней|днеи|дня|день|dias?|jours?)(?![a-zа-я])|(\d{1,3})\s*[天日][后後]|(\d{1,3})\s*दिन\s*(?:बाद|में)/);
  if (m) return { iso: addDaysISO(todayISO, +(m[1] || m[2] || m[3])), rolled: false, start: m.index, end: m.index + m[0].length };
  return (
    rel(/(?<![a-zа-я])(?:dopodomani|day\s+after\s+tomorrow|poimaine|послезавтра|pasado\s+manana|depois\s+de\s+amanha|apres[\s-]+demain)(?![a-zа-я])|后天|後天|明後日|明后日|(?<![\u0900-\u097f])परसों(?![\u0900-\u097f])/, 2) ||
    rel(/(?<![a-zа-я])(?:domani|tomorrow|maine|завтра|manana|amanha|demain)(?![a-zа-я])|明天|明日|(?<![\u0900-\u097f])कल(?![\u0900-\u097f])/, 1) ||
    rel(/(?<![a-zа-я])(?:oggi|today|azi|сегодня|hoy|hoje|aujourd['’]?hui)(?![a-zа-я])|今天|今日|(?<![\u0900-\u097f])आज(?![\u0900-\u097f])/, 0)
  );
}
// Importo: preferisce il numero vicino a un simbolo/parola di valuta; gestisce 1.200,50 e 1,200.50.
function dueFindAmount(norm) {
  const cands = [];
  for (const x of norm.matchAll(/(\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?(?![0-9])|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)/g)) {
    const raw = x[1];
    const start = x.index;
    const end = start + raw.length;
    const after = norm.slice(end, end + 12);
    const before = norm.slice(Math.max(0, start - 8), start);
    const curAfter = after.match(new RegExp(`^\\s*${DUE_CURRENCY}`));
    const curBefore = before.match(new RegExp(`${DUE_CURRENCY}\\s*$`));
    let value;
    if (/^\d{1,3}([ \u00a0\u202f]\d{3})+([.,]\d{1,2})?$/.test(raw)) value = parseFloat(raw.replace(/[ \u00a0\u202f]/g, "").replace(",", "."));
    else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw)) value = parseFloat(raw.replace(/\./g, "").replace(",", "."));
    else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(raw)) value = parseFloat(raw.replace(/,/g, ""));
    else value = parseFloat(raw.replace(",", "."));
    if (!(value > 0) || value >= 1e9) continue;
    cands.push({
      value,
      near: !!(curAfter || curBefore),
      start: curBefore ? start - curBefore[0].length : start,
      end: curAfter ? end + curAfter[0].length : end,
    });
  }
  return cands.find((c) => c.near) || cands[0] || null;
}
const DUE_FILLER_ANY = new Set([
  "ricordami", "ricordati", "promemoria", "avvisami", "che", "devo", "dobbiamo", "dovro", "pagare", "pago", "euro", "eur", "euros",
  "remind", "me", "that", "need", "needs", "must", "have", "pay", "should", "usd", "ca", "sa", "trebuie", "platesc", "lei", "ron",
  "напомни", "мне", "надо", "нужно", "что", "заплатить", "оплатить",
  "recuerdame", "recuerda", "recordatorio", "avisame", "que", "debo", "tengo", "pagar", "lembre", "lembreme", "lembrete", "avise", "aviseme", "preciso", "tenho", "reais", "मुझे", "मैं", "याद", "दिलाना", "rappelle", "rappellemoi", "rappelez", "rappelezmoi", "rappeler", "moi", "que", "dois", "doit", "payer", "paye", "payez", "verser", "paiement", "echeance", "toucher", "recevoir", "encaisser", "दिलाएं", "दिला", "ना", "मिलेगी", "मिलेगा", "मिलेंगे", "मिलना", "करना", "करनी", "भरना", "भरनी", "भरने", "देना", "देने", "चुकाना", "चुकाने", "है", "हैं", "होगा", "होंगे", "रिमाइंडर", "भुगतान", "रुपये", "रुपए", "रुपया", "रु", "cobrar", "cobro", "recibir", "receber", "recebo",
]);
const DUE_FILLER_EDGE = new Set([
  "il", "lo", "la", "le", "i", "gli", "l", "un", "una", "uno", "di", "del", "dello", "della", "dei", "a", "al", "alla", "da", "per", "entro", "in", "su", "e",
  "the", "an", "to", "for", "on", "by", "of", "and", "pe", "de", "din", "pentru", "si", "за", "на", "в", "до", "к", "по", "и",
  "el", "los", "las", "unos", "unas", "al", "para", "por", "en", "y", "o", "dia", "को", "के", "का", "की", "में", "से", "पर", "तक", "लिए", "le", "la", "les", "un", "une", "des", "du", "de", "d", "au", "aux", "pour", "sur", "en", "et", "l", "mon", "ma", "mes", "ce", "cette", "os", "as", "um", "uma", "do", "dos", "das", "no", "na", "ao", "em", "pelo",
]);
const DUE_DEFAULT_LABEL = { it: "Scadenza", en: "Due payment", ro: "Scadență", ru: "Платёж", zh: "到期付款", es: "Vencimiento", pt: "Vencimento", ja: "支払い期限", hi: "भुगतान की तारीख", fr: "Échéance" };
function dueExtractLabel(rawWork, normWork, lang) {
  let text = rawWork;
  // dopo "per" / "for" / "pentru" / "за" c'è l'oggetto del pagamento
  const kw = normWork.match(/(?<![a-zа-я])(?:per|for|pentru|за|para|por|pour)(?![a-zа-я])|[为為]|用于|关于/);
  if (kw) {
    const after = text.slice(kw.index + kw[0].length);
    if (after.trim().length >= 2) text = after;
  }
  const clean = (w) => normalizeText(w).replace(/[^a-zа-яё0-9'\u0900-\u0963\u0966-\u097f]/g, "");
  let toks = text.split(/\s+/).filter(Boolean).filter((w) => !DUE_FILLER_ANY.has(clean(w)));
  while (toks.length && DUE_FILLER_EDGE.has(clean(toks[0]))) toks.shift();
  while (toks.length && DUE_FILLER_EDGE.has(clean(toks[toks.length - 1]))) toks.pop();
  let label = toks.join(" ");
  label = label.replace(/提醒我?|需要|我|要|得|付款|支付|付|请|把|块|塊|欧元|元|欧/g, "");
  // giapponese: via i verbi di pagamento/incasso e le formule di promemoria, poi i frammenti rimasti da soli
  // (particelle, "して") e le particelle ai bordi ("保険料を" → "保険料")
  label = label.replace(/(?:を)?(?:支払う|支払い|払う|払い|払わ(?:なきゃ|ないと|なければ(?:いけない|ならない)?)|納める|もらう|もらえる|受け取る|受け取り|入金される?)(?:の|こと)?/g, "").replace(/リマインド(?:して(?:ください)?)?|リマインダー|思い出させて|忘れないように|ください/g, "").replace(/来年|再来年|今年/g, "");
  if (/[ぁ-んァ-ヶ一-龥]/.test(label)) {
    label = label.split(/\s+/).filter((w) => w && !/^[をにのはがでと、。]*(?:して|ください)?$/.test(w)).join(" ")
      .replace(/([ぁ-んァ-ヶ一-龥ー])\s+(?=[ぁ-んァ-ヶ一-龥ー])/g, "$1")
      .replace(/^[をにのはがでと、。\s]+|[をにのはがでと、。\s]+$/g, "");
  }
  label = label.replace(/^(?:l|un|dell|all|dall|sull|nell|d)['’]\s*/i, "").replace(/^[\s,.;:!?\-–।]+|[\s,.;:!?\-–।]+$/g, "");
  if (!label) return DUE_DEFAULT_LABEL[lang] || DUE_DEFAULT_LABEL.it;
  label = label.slice(0, 60);
  return label.charAt(0).toUpperCase() + label.slice(1);
}
// Riconosce "ricordami che il 23 novembre devo pagare 200 per l'assicurazione" (e gli equivalenti in en/ro/ru/zh).
// Ritorna null se il messaggio non è un promemoria; { ok:false, reason } se lo è ma manca la data o l'importo;
// altrimenti { ok:true, due: {...campi}, rolled } (rolled = la data di quest'anno era passata: ho scelto l'anno dopo).
function parseDueCommand(rawText, todayISO, lang, account) {
  const raw = rawText.normalize("NFC");
  const norm = normalizeSameLength(raw);
  const trig = norm.match(DUE_TRIGGER_RE);
  if (!trig) return null;
  let work = norm;
  let rawWork = raw;
  const cut = (a, b) => {
    work = work.slice(0, a) + " ".repeat(b - a) + work.slice(b);
    rawWork = rawWork.slice(0, a) + " ".repeat(b - a) + rawWork.slice(b);
  };
  cut(trig.index, trig.index + trig[0].length);
  const found = dueFindDate(work, todayISO);
  if (!found) return { ok: false, reason: "date" };
  cut(found.start, found.end);
  let repeat = "none";
  for (const [key, re] of DUE_REPEAT_RES) {
    const x = work.match(re);
    if (x) { repeat = key; cut(x.index, x.index + x[0].length); break; }
  }
  const isIncome = DUE_INCOME_RE.test(work);
  const amt = dueFindAmount(work);
  if (!amt) return { ok: false, reason: "amount" };
  cut(amt.start, amt.end);
  const label = dueExtractLabel(rawWork, work, lang);
  let category = "";
  if (account && account.categories) category = detectCategory(normalizeText(label), account.categories, account.learnedTerms) || "";
  return { ok: true, rolled: found.rolled, due: { label, amount: amt.value, type: isIncome ? "entrata" : "spesa", category, date: found.iso, repeat } };
}
// "quali scadenze ho?" / "what's due" / "scadențe" / "мои платежи" / "到期款项": solo se è l'intero messaggio.
const DUE_LIST_PATTERNS = [
  /^(?:quali|che|mostrami|mostra|elenca|dimmi)?\s*(?:le\s+)?(?:mie\s+)?(?:prossime\s+)?scadenze(?:\s+ho)?\s*[?.!]*$/,
  /^(?:what(?:'s|\s+is)?\s+due|what\s+(?:deadlines|payments)\s+do\s+i\s+have|(?:show|list)\s+(?:me\s+)?(?:my\s+|the\s+)?(?:upcoming\s+)?(?:deadlines|dues|payments)|(?:my\s+|upcoming\s+)(?:deadlines|dues|payments)|deadlines)\s*[?.!]*$/,
  /^(?:ce\s+)?(?:arata(?:-mi)?\s+)?(?:urmatoarele\s+|scadentele\s+mele|scadentele|scadente)(?:\s+am)?\s*[?.!]*$/,
  /^(?:какие\s+)?(?:у\s+меня\s+)?(?:предстоящие\s+|ближайшие\s+|мои\s+)?(?:платежи|сроки|напоминания)(?:\s+у\s+меня)?\s*[?.!]*$/,
  /^[¿¡]?\s*(?:cuales|que|muestrame|muestra|dime|lista)?\s*(?:mis\s+)?(?:proximos\s+)?(?:vencimientos|pagos\s+pendientes|pagos|deudas)(?:\s+tengo)?\s*[?.!]*$/,
  /^(?:quais|que|mostre|mostra|liste|diga)?\s*(?:me\s+)?(?:os\s+)?(?:meus\s+)?(?:proximos\s+)?(?:vencimentos|pagamentos\s+pendentes|pagamentos|dividas)(?:\s+eu\s+tenho|\s+tenho)?\s*[?.!]*$/,
  /^(?:quelles|quels|montre-moi|montre|affiche|liste|mes|les)?\s*(?:mes\s+)?(?:prochaines?\s+)?(?:echeances|paiements\s+a\s+venir|paiements|dettes|rappels)(?:\s+a\s+venir)?(?:\s+ai-je|\s+j'ai)?\s*[?.!]*$/,
  /^(?:मेरे|मेरी|आगामी|आने\s*वाले|आने\s*वाली|कौन\s*से|कौन\s*सी)?\s*(?:आगामी\s*)?(?:भुगतान|देय|बकाया|रिमाइंडर)(?:\s*(?:तिथियां|तिथियाँ|तारीखें|सूची|लिस्ट|बाकी|दिखाओ|दिखाएं|बताओ|क्या|हैं|है))*\s*[?।.!]*$/,
  /^(?:私の|今後の|これからの|直近の|近日中の)?(?:(?:支払い|支払|期限|リマインダー)の?)+(?:一覧|リスト)?(?:は|を見せて|を教えて|を表示して?)?[？?。.!！]*$/,
  /^(?:我的|查看|显示)?(?:近期|即将)?(?:到期|待付款|待付)(?:的)?(?:款项|付款|账单|事项|提醒)?(?:有哪些|是什么)?\s*[？?。.!！]*$/,
];
function matchDueListCommand(rawText) {
  const n = normalizeText(rawText).trim();
  return DUE_LIST_PATTERNS.some((re) => re.test(n));
}

// ============================================================
// Parser locale (IT / EN / RO / RU / ZH) — capisce le richieste più comuni
// SENZA chiamare l'AI: gratuito, istantaneo, funziona offline.
// L'AI resta solo come fallback per le frasi che questo non capisce.
// ============================================================
// ---- Sottounità delle valute (centesimi, bani, copechi, pence, 角/分…) ----
// Trasforma le frasi con la sottounità in un numero decimale, PRIMA di ogni altro riconoscimento:
//   "5 euro e 50 centesimi" → "5.50"   "50 centesimi" → "0.50"   "5 lei și 50 de bani" → "5.50"
//   "5 рублей 50 копеек" → "5.50"   "5元5角" → "5.50"   "2 pounds 50 pence" → "2.50"   "50p" → "0.50" (solo conti in sterline)
// Così funzionano allo stesso modo spese, entrate, scadenze e correzioni. Il testo mostrato in chat resta quello scritto dall'utente.
const SUB_MAJOR = "euros?|eur|€|dollar[oi]?|dollars?|usd|\\$|sterlin[ae]|pounds?|gbp|£|lei|leu|ron|mdl|рубл(?:ь|я|ей)|руб\\.?|rub|₽|yuan|rmb|cny|¥|pesos?|rupe[ei]s?|rupi[ae]|inr|₹|grivn[ae]|hryvnias?|uah|гривн[яіи]|гривень|грн\\.?|zlot[yi]|złot(?:y|ych|e)|pln|franchi|francs?|chf|dirham|mad|lire?|lira|try|yen|jpy|reais|real|brl|d[oó]lar(?:es)?";
const SUB_CENT = "centesim[oi]|cents?|centavos?|c[eé]ntimos?|centimes?|bănu[țt]i?|ban(?:i|ul|ului)?|копе[йе]к(?:а|и)?|коп\\.?|pence|pennies|penny|groszy|grosze?|grosz|paise|paisa|kopiy(?:ok|ka|ky)|копій(?:ка|ки|ок)";
const SUB_LINK = "e|ed|and|și|si|y|et|con|com|и|,|\\+";
const fmtSub = (x) => (Math.round(x * 100) / 100).toFixed(2);
const RE_SUB_A = new RegExp(`(?<![\\d.,])(?:[$€£¥₽]\\s*)?(\\d+)(?![\\d.,])\\s*(?:${SUB_MAJOR})?\\s*(?:${SUB_LINK})?\\s*(\\d{1,2})(?![\\d.,])\\s*(?:de\\s+)?(?:${SUB_CENT})(?![\\p{L}\\p{N}])`, "giu");
const RE_SUB_C = new RegExp(`(?<![\\d.,])(\\d+(?:[.,]\\d+)?)\\s*(?:de\\s+)?(?:${SUB_CENT})(?![\\p{L}\\p{N}])`, "giu");
const RE_SUB_PENCE = /(?<![\d.,\p{L}])(\d{1,3})p(?![\p{L}\p{N}])/giu;
function normalizeSubunits(text, currencyCode) {
  let t = String(text || "");
  // cifre a larghezza intera (１５００ → 1500): le tastiere giapponesi e cinesi le producono spesso
  t = t.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)).replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/(\d)．(\d)/g, "$1.$2");
  // francese: "1er" → "1"; "1 500" / "2 300 000" (spazio, anche non separabile) → numero semplice
  t = t.replace(/\b(\d{1,2})(?:er|re|ère)\b/gi, "$1");
  t = t.replace(/(?<![\d.,])[1-9]\d{0,2}(?:[\u00a0\u202f ]\d{3})+(?!\d)/g, (m) => m.replace(/[\u00a0\u202f ]/g, ""));
  // raggruppamento indiano delle cifre: "1,00,000" (un lakh) / "12,50,000" → numero semplice
  t = t.replace(/(?<![\d.,])[1-9]\d?(?:,\d{2})+,\d{3}(?!\d)/g, (m) => m.replace(/,/g, ""));
  // separatori delle migliaia: "2,500" / "1.500" / "1.234,56" / "1,234.56" → numero semplice
  // (i soldi hanno al massimo 2 decimali: 3 cifre dopo il separatore sono migliaia, non decimali)
  t = t.replace(/(?<![\d.,])[1-9]\d{0,2}(?:\.\d{3})+,\d{1,2}(?!\d)/g, (m) => m.replace(/\./g, "").replace(",", "."));
  t = t.replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+\.\d{1,2}(?!\d)/g, (m) => m.replace(/,/g, ""));
  t = t.replace(/(?<![\d.,])[1-9]\d{0,2}(?:[.,]\d{3})+(?!\d|[.,]\d)/g, (m) => m.replace(/[.,]/g, ""));
  // hindi: डेढ़ = 1,5; ढाई = 2,5; poi लाख = 100 000, हज़ार = 1 000, करोड़ = 10 000 000 ("2 लाख 50 हज़ार रुपये" → 250000)
  t = t.replace(/डे(?:ढ\u093c?|\u095d)/g, "1.5").replace(/ढाई/g, "2.5");
  t = t.replace(/(\d+(?:\.\d+)?)\s*लाख(?:\s*(\d+)\s*ह(?:ज\u093c?|\u095b)ार)?(?:\s*(\d+))?/g, (_m, a, b, c) => String(Math.round(+a * 100000 + (b ? +b * 1000 : 0) + (c ? +c : 0))));
  t = t.replace(/(\d+(?:\.\d+)?)\s*ह(?:ज\u093c?|\u095b)ार(?:\s*(\d+))?/g, (_m, a, c) => String(Math.round(+a * 1000 + (c ? +c : 0))));
  t = t.replace(/(\d+(?:\.\d+)?)\s*करो(?:ड\u093c?|\u095c)/g, (_m, a) => String(Math.round(+a * 10000000)));
  // 万 = 10 000 e 千 = 1 000 (giapponese e cinese): "3万円" → "30000円", "1万5千円" → "15000円"
  t = t.replace(/(\d+(?:\.\d+)?)\s*万(?:\s*(\d+)\s*千)?(?:\s*(\d+))?/g, (_m, a, b, c) => String(Math.round(+a * 10000 + (b ? +b * 1000 : 0) + (c ? +c : 0))));
  t = t.replace(/(\d+(?:\.\d+)?)\s*千(?!米)(?:\s*(\d+))?/g, (_m, a, c) => String(Math.round(+a * 1000 + (c ? +c : 0))));
  // cinese: 元/块 + 角/毛 (decimi) + 分 (centesimi)
  t = t.replace(/(\d+)\s*(?:元|块钱?|圆)\s*(\d)\s*(?:角|毛)(?:\s*(\d)\s*分)?/gu, (_m, a, b, c) => fmtSub(+a + +b / 10 + (c ? +c / 100 : 0)));
  t = t.replace(/(\d+)\s*(?:元|块钱?|圆)\s*(\d{1,2})\s*分/gu, (_m, a, b) => fmtSub(+a + +b / 100));
  t = t.replace(/(\d+(?:\.\d+)?)\s*(?:角|毛)(?:\s*(\d)\s*分)?/gu, (_m, a, c) => fmtSub(+a / 10 + (c ? +c / 100 : 0)));
  t = t.replace(/(\d+(?:\.\d+)?)\s*分/gu, (_m, a) => fmtSub(+a / 100));
  // altre lingue: "5 euro e 50 centesimi", poi "50 centesimi" da solo
  t = t.replace(RE_SUB_A, (_m, a, b) => fmtSub(+a + +b / 100));
  t = t.replace(RE_SUB_C, (_m, a) => fmtSub(parseFloat(a.replace(",", ".")) / 100));
  if (currencyCode === "GBP") t = t.replace(RE_SUB_PENCE, (_m, a) => fmtSub(+a / 100));
  return t;
}
const NUM_REGEX = /(\d+(?:[.,]\d{1,2})?)/;

const INCOME_WORDS = [
  "guadagnat", "ricevut", "incassat", "stipendio", "entrata", "entrate", "aggiung", "deposit", "accredit", "reddito", "pagett", "vinto", "vinta",
  "earned", "received", "income", "add", "added", "deposit", "credited", "salary", "paid me", "got paid", "allowance", "won", "i won", "gain", "gained",
  "castigat", "primit", "venit", "adaug", "salariu", "depus", "depune", "am invins", "invins", "am castigat",
  "заработал", "заработала", "получил", "получила", "доход", "добав", "депозит", "зарплата", "выиграл", "выиграла",
  "赚了", "收到", "收入", "添加", "存入", "工资", "赢了",
  // spagnolo e portoghese (NON "ingres": in portoghese «ingresso» è un biglietto; NON "receita": è anche la ricetta/prescrizione)
  "稼い", "稼ぎ", "もらっ", "もらいま", "受け取", "収入", "入金", "給料", "給与", "ボーナス", "お小遣い", "報酬",
  "gane", "he ganado", "ganancia", "recibi", "recibido", "cobre", "ingreso", "ingresad", "ingrese", "sueldo", "salario", "nomina", "paguita", "me pagaron", "anad", "agreg", "adicion",
  "ganhei", "ganho", "ganhamos", "recebi", "recebido", "mesada", "rendimento",
  // hindi (NON "आय": «आयकर» è l'imposta sul reddito, quindi una spesa)
  "gagn", "salaire", "revenu", "recu ", "recue ", "recus ", "touche ", "encaiss", "benefice", "ajout", "depose", "depot", "rembours", "कमाए", "कमाया", "कमाई", "आमदनी", "प्राप्त", "वेतन", "सैलरी", "तनख्वाह", "पगार", "जमा", "मिले", "मिला", "मिली", "जीते", "जीता", "बोनस",
];
const EXPENSE_WORDS = [
  "spes", "pagat", "tolt", "togli", "rimuov", "sottra", "uscita", "uscite", "comprat", "acquistat", "costat",
  "spent", "paid", "bought", "purchase", "remove", "subtract", "expense", "cost",
  "cheltuit", "platit", "cumparat", "scade", "scoate", "cheltuial",
  "потратил", "потратила", "заплатил", "заплатила", "купил", "купила", "убрать", "расход",
  "花了", "支付", "买了", "删除", "支出",
  "使っ", "使いま", "払っ", "払いま", "支払", "買っ", "買いま", "購入", "支出", "出費",
  "gast", "pague", "pagado", "pagamos", "compr", "adquiri", "salida", "egreso", "quit", "retire",
  "paguei", "despes", "retirei",
  "depens", "paye", "payer", "paiement", "achet", "achat", "खर्च", "खरीद", "भुगतान", "चुकाए", "चुकाया", "चुकाई", "अदा", "भरा",
];
const CATEGORY_SYNONYMS = {
  cibo: ["cibo", "alimentar", "spesa alimentare", "food", "grocer", "mancare", "restaurant", "ristorante", "supermerc", "supermarche", "nourriture", "courses", "epicerie", "boulangerie", "dejeuner", "repas", "cantine", "traiteur", "खाना", "खाने", "भोजन", "राशन", "किराना", "सब्जी", "रेस्तरां", "रेस्टोरेंट", "नाश्ता", "दूध", "चाय", "कैफे", "स्विगी", "जोमैटो", "ज़ोमैटो", "食費", "食べ", "ランチ", "ディナー", "朝食", "昼食", "夕食", "外食", "スーパー", "コンビニ", "レストラン", "カフェ", "食料", "食品", "=super", "comida", "alimentac", "almuerz", "almoc", "mercado", "panaderia", "padaria", "lanche", "еда", "продукты", "食物", "餐饮", "超市"],
  casa: ["casa", "affitto", "bollet", "house", "rent", "utilit", "=bill", "=bills", "loyer", "electricite", "=gaz", "=eau", "charges", "copropriete", "hypotheque", "logement", "menage", "मकान", "घर का किराया", "बिजली", "रेंट", "पानी का बिल", "गैस", "इंटरनेट", "वाईफाई", "मेंटेनेंस", "रखरखाव", "सोसाइटी", "家賃", "光熱費", "電気代", "ガス代", "水道代", "住居", "住宅", "管理費", "chirie", "factur", "fatura", "alquiler", "aluguel", "hipoteca", "hogar", "vivienda", "moradia", "condominio", "electricidad", "eletricidade", "=agua", "=luz", "дом", "аренда", "счета", "房租", "账单"],
  trasporti: ["trasport", "benzina", "treno", "autobus", "transport", "bus", "=train", "=trains", "fuel", "=gas", "tren", "combustibil", "metrou", "metro", "taxi", "uber", "essence", "carburant", "gazole", "diesel", "peage", "navigo", "sncf", "ratp", "billet de train", "avion", "यातायात", "परिवहन", "पेट्रोल", "डीजल", "डीज़ल", "ऑटो", "टैक्सी", "उबर", "ओला", "मेट्रो", "रेल", "ट्रेन", "बस का", "बस से", "बस टिकट", "फास्टैग", "टोल", "पार्किंग", "सीएनजी", "बाइक", "कैब", "फ्लाइट", "交通", "電車", "バス", "タクシー", "ガソリン", "駐車", "高速", "新幹線", "地下鉄", "切符", "定期", "gasolina", "combustible", "combustivel", "onibus", "pasaje", "passagem", "peaje", "pedagio", "estacionamiento", "estacionamento", "colectivo", "subte", "=trem", "транспорт", "бензин", "交通", "汽油", "公交"],
  svago: ["svago", "divertiment", "cinema", "shopping", "hobby", "=fun", "loisir", "sortie", "=jeu", "=jeux", "concert", "soiree", "vacances", "voyage", "abonnement", "मनोरंजन", "फिल्म", "फ़िल्म", "सिनेमा", "मूवी", "गेम", "शॉपिंग", "घूमना", "घूमने", "सैर", "छुट्टी", "पार्टी", "पिकनिक", "नेटफ्लिक्स", "शौक", "娯楽", "遊び", "映画", "趣味", "ゲーム", "ショッピング", "旅行", "飲み会", "カラオケ", "レジャー", "entertainment", "distrac", "joc", "gioc", "ocio", "diversion", "diversao", "lazer", "=cine", "pelicula", "filme", "fiesta", "festa", "juego", "jogo", "compras", "развлечения", "娱乐"],
  salute: ["salute", "farmacia", "medico", "health", "pharmac", "doctor", "sanatate", "farmacie", "medic", "sante", "pharmacie", "medecin", "docteur", "dentiste", "hopital", "ordonnance", "mutuelle", "lunettes", "soins", "स्वास्थ्य", "दवा", "अस्पताल", "डॉक्टर", "इलाज", "फार्मेसी", "मेडिकल", "क्लिनिक", "चश्मा", "医療", "病院", "薬", "薬局", "歯医者", "健康", "ドラッグストア", "salud", "saude", "dentista", "hospital", "remedio", "здоровье", "аптека", "健康", "药店"],
  risparmi: ["risparmi", "saving", "economii", "risparmio", "epargne", "economies", "placement", "livret", "बचत", "सेविंग", "निवेश", "एसआईपी", "म्यूचुअल फंड", "貯金", "貯蓄", "積立", "ahorr", "poupan", "economias", "сбережения", "储蓄"],
  altro: ["altro", "varie", "other", "misc", "altele", "autre", "autres", "divers", "अन्य", "विविध", "その他", "雑費", "諸経費", "otro", "outro", "varios", "diversos", "другое", "其他"],
};
const BALANCE_WORDS = ["saldo", "balance", "sold", "баланс", "余额", "残高", "残り", "残って", "बैलेंस", "शेष", "solde"];
const MONEY_WORDS = ["soldi", "money", "bani", "fondi", "funds", "деньги", "钱", "dinero", "dinheiro", "plata", "fondos", "fundos", "所持金", "手持ち", "पैसे", "पैसा", "argent"];
const SPENT_QUERY_WORDS = ["quanto ho speso", "quanto ho pagato", "how much have i spent", "how much did i spend", "cat am cheltuit", "сколько я потратил", "我花了多少", "cuanto he gastado", "cuanto gaste", "cuanto he pagado", "cuanto pague", "quanto gastei", "quanto eu gastei", "quanto paguei", "quanto gastamos", "quanti soldi ho speso", "cuanto dinero he gastado", "cuanto dinero gaste", "quanto dinheiro gastei", "combien j'ai depense", "combien ai-je depense", "combien ai je depense", "combien je depense", "combien depense-je", "combien j'ai paye", "combien ai-je paye", "combien d'argent j'ai depense", "combien d'argent ai-je depense", "いくら使っ", "いくら払っ", "いくら使いま", "どれくらい使っ", "どのくらい使っ", "どれぐらい使っ", "どのぐらい使っ", "कितना खर्च", "कितने रुपये खर्च", "कितने पैसे खर्च", "कितना खरीद"];
const EARNED_QUERY_WORDS = ["quanto ho guadagnato", "quanto ho ricevuto", "how much have i earned", "how much did i earn", "cat am castigat", "сколько я заработал", "我赚了多少", "cuanto he ganado", "cuanto gane", "cuanto he recibido", "cuanto recibi", "quanto ganhei", "quanto eu ganhei", "quanto recebi", "quanti soldi ho guadagnato", "cuanto dinero he ganado", "cuanto dinero gane", "quanto dinheiro ganhei", "combien j'ai gagne", "combien ai-je gagne", "combien ai je gagne", "combien j'ai recu", "combien ai-je recu", "combien d'argent j'ai gagne", "combien d'argent ai-je gagne", "いくら稼い", "いくらもらっ", "いくら受け取", "どれくらい稼い", "どのくらい稼い", "कितना कमाया", "कितने रुपये कमाए", "कितने पैसे कमाए", "कितनी कमाई", "कितनी आमदनी"];
const PERIOD_WORDS = {
  today: ["oggi", "today", "azi", "сегодня", "今天", "hoy", "hoje", "今日", "आज", "aujourd'hui"],
  week: ["questa settimana", "this week", "saptamana", "на этой неделе", "这周", "esta semana", "essa semana", "今週", "इस हफ्ते", "इस सप्ताह", "cette semaine"],
  month: ["questo mese", "this month", "luna aceasta", "в этом месяце", "这个月", "este mes", "esse mes", "今月", "इस महीने", "इस माह", "ce mois"],
  lastMonth: ["mese scorso", "last month", "luna trecuta", "в прошлом месяце", "上个月", "mes pasado", "mes passado", "先月", "पिछले महीने", "पिछले माह", "mois dernier", "mois passe", "mois precedent"],
  year: ["quest'anno", "questanno", "this year", "anul acesta", "в этом году", "今年", "este ano", "esse ano", "इस साल", "इस वर्ष", "cette annee"],
};

function normalizeText(s) {
  return s.toLowerCase().replace(/[\u2019\u2018\u00b4`]/g, "'").normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
}
function matchAny(text, words) {
  return words.some((w) => text.includes(normalizeText(w)));
}
// match esatto sulla parola intera (evita falsi positivi tipo "soldi" che contiene "sold")
function matchWholeWord(text, word) {
  return new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(text);
}
function matchAnyWhole(text, words) {
  return words.some((w) => matchWholeWord(text, normalizeText(w)));
}
// controlla se il testo contiene una delle parole insegnate esplicitamente dall'utente (es. "vinto" -> "entrata")
function matchesCustomType(text, customTypeWords, type) {
  if (!customTypeWords) return false;
  return Object.entries(customTypeWords).some(([word, t]) => t === type && matchWholeWord(text, normalizeText(word)));
}
// riconosce comandi del tipo "parola = significato" (es. "vinto=guadagno") per insegnare nuove parole
function parseTeachCommand(rawText) {
  const m = rawText.match(/^\s*([^=]{1,40})=([^=]{1,60})\s*$/);
  if (!m) return null;
  const rawWord = m[1].trim();
  const rawMeaning = m[2].trim();
  if (!rawWord || !rawMeaning) return null;
  const wordNorm = normalizeText(rawWord).trim();
  const meaningNorm = normalizeText(rawMeaning).trim();
  // la parola insegnata deve essere un termine semplice, senza numeri (max 3 parole)
  if (!/^[a-z\u00e0-\u017e\u0400-\u04FF\u0900-\u097f\u3040-\u30ff\u4e00-\u9fff\s]+$/.test(wordNorm)) return null;
  if (wordNorm.split(/\s+/).length > 3) return null;
  return { word: wordNorm, meaningNorm, meaningRaw: rawMeaning };
}
function detectCategory(text, categories, learnedTerms) {
  for (const [id, c] of Object.entries(categories)) {
    if (text.includes(normalizeText(c.label))) return id;
  }
  // parole imparate dalle scelte manuali precedenti dell'utente: hanno priorità sul dizionario generico
  if (learnedTerms) {
    for (const [word, catId] of Object.entries(learnedTerms)) {
      if (categories[catId] && matchWholeWord(text, word)) return catId;
    }
  }
  for (const [defId, syns] of Object.entries(CATEGORY_SYNONYMS)) {
    // le voci che iniziano con "=" valgono solo come parola intera (es. "gas" non deve scattare dentro "gasté")
    if (syns.some((s) => (s.startsWith("=") ? matchWholeWord(text, normalizeText(s.slice(1))) : text.includes(normalizeText(s))))) {
      if (categories[defId]) return defId;
      const found = Object.entries(categories).find(([id, c]) => normalizeText(c.label).includes(defId));
      if (found) return found[0];
    }
  }
  return null;
}
const GENERIC_STOP_WORDS = new Set([
  "a", "di", "in", "il", "la", "lo", "le", "gli", "un", "una", "per", "con", "e", "o", "al", "dal", "del", "della", "sul", "nel", "che",
  "the", "an", "to", "from", "of", "for", "and", "or", "on", "at",
  "de", "din", "cu", "pentru", "si", "un", "o", "la",
  "euro", "euros", "eur", "lei", "ron",
  "el", "los", "las", "unos", "unas", "del", "para", "por", "en", "y", "os", "as", "um", "uma", "do", "dos", "das", "no", "na", "em", "com",
  "का", "की", "के", "को", "में", "से", "पर", "और", "है", "हैं", "था", "थी", "ने", "मैंने", "मुझे", "एक", "रुपये", "रुपए", "रु", "किए", "किया", "लिए", "भी", "तो",
  "le", "la", "les", "un", "une", "des", "du", "de", "d", "au", "aux", "pour", "sur", "en", "et", "ou", "mon", "ma", "mes", "euros", "euro",
]);
function isKnownTriggerWord(word) {
  return INCOME_WORDS.some((w) => word.startsWith(normalizeText(w))) || EXPENSE_WORDS.some((w) => word.startsWith(normalizeText(w)));
}
// estrae le parole "insegnabili" da un messaggio: quelle che restano dopo aver tolto
// numeri, parole note (verbi entrata/uscita) e parole troppo generiche
function extractLearnableWords(rawText) {
  const norm = normalizeText(rawText).replace(NUM_REGEX, " ");
  const words = norm.split(/[^a-z\u00e0-\u017e\u0400-\u04FF\u0900-\u097f\u3040-\u30ff\u4e00-\u9fff]+/).filter(Boolean);
  return words.filter((w) => w.length >= 2 && !GENERIC_STOP_WORDS.has(w) && !isKnownTriggerWord(w));
}
function detectPeriod(text) {
  for (const [key, words] of Object.entries(PERIOD_WORDS)) {
    if (matchAny(text, words)) return key;
  }
  return null;
}
function inPeriod(dateStr, period) {
  if (!period) return true;
  const d = new Date(dateStr + "T00:00:00");
  const now = new Date();
  if (period === "today") return dateStr === todayISO();
  if (period === "week") {
    const t0 = todayISO();
    const { y, m, d: dd } = isoParts(t0);
    const dow = new Date(Date.UTC(y, m - 1, dd)).getUTCDay(); // 0 = domenica
    return dateStr >= addDaysISO(t0, -((dow + 6) % 7)); // la settimana comincia di lunedì e include la domenica
  }
  if (period === "month") return dateStr.slice(0, 7) === todayISO().slice(0, 7);
  if (period === "lastMonth") {
    const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return dateStr.slice(0, 7) === `${lm.getFullYear()}-${pad2(lm.getMonth() + 1)}`;
  }
  if (period === "year") return dateStr.slice(0, 4) === todayISO().slice(0, 4);
  return true;
}


// Divide un messaggio in più comandi quando l'utente ne descrive più di uno nella stessa
// frase (es. "aggiungi €7 in trasporti e togli €2 da svago"). Ogni pezzo verrà poi
// interpretato separatamente come una transazione a sé stante.
function splitCompoundSegments(rawText) {
  const parts = rawText.split(/\s+(?:e|and|și|si|y|и|和|और|et)\s+/i).map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts : null;
}

// Riconosce una singola transazione (importo + categoria + tipo) da un pezzo di testo.
// Usata sia per i messaggi normali sia per ciascun pezzo di un messaggio composto.
function parseTransactionOnly(rawText, account) {
  const text = normalizeText(rawText.trim());
  const numMatch = rawText.match(NUM_REGEX);
  if (!numMatch) return { kind: "unrecognized" };
  const amount = parseFloat(numMatch[1].replace(",", "."));
  if (!amount || amount <= 0) return { kind: "unrecognized" };

  let transactionType;
  if (matchAny(text, INCOME_WORDS) || matchesCustomType(text, account.customTypeWords, "entrata")) transactionType = "entrata";
  else if (matchAny(text, EXPENSE_WORDS) || matchesCustomType(text, account.customTypeWords, "spesa")) transactionType = "spesa";
  else transactionType = "spesa"; // un importo "nudo" (es. "20 cibo") è quasi sempre una spesa

  const catId = detectCategory(text, account.categories, account.learnedTerms);
  const note = rawText.replace(NUM_REGEX, "").trim().slice(0, 60);

  if (!catId) return { kind: "need_category", amount, transactionType, note };
  return { kind: "transaction", amount, transactionType, category: catId, note };
}

// Riconosce il comando "Modifica saldo a [cifra]" (e equivalenti nelle altre lingue)
// per impostare direttamente il saldo totale del conto, ricalcolando le categorie per percentuale.
const SET_BALANCE_PATTERNS = [
  /modifica\s+(?:il\s+)?saldo\s+a\s+([\d.,]+)/i,
  /set\s+balance\s+to\s+([\d.,]+)/i,
  /modific[ăa]\s+soldul\s+la\s+([\d.,]+)/i,
  /измени(?:ть)?\s+баланс\s+на\s+([\d.,]+)/i,
  /修改余额为\s*([\d.,]+)/i,
  /(?:modificar|cambiar|establecer)\s+(?:el\s+)?saldo\s+(?:a|en)\s+([\d.,]+)/i,
  /(?:alterar|modificar|mudar|definir)\s+(?:o\s+)?saldo\s+(?:para|em)\s+([\d.,]+)/i,
  /残高を?\s*([\d.,]+)\s*円?\s*(?:に|へ|と)?\s*(?:変更|修正|設定|セット|更新)/,
  /(?:बैलेंस|शेष\s*राशि)\s*(?:को\s*)?(?:₹\s*)?([\d.,]+)\s*(?:रुपये|रुपए|रु|₹)?\s*(?:पर\s*)?(?:सेट|कर|बदल|अपडेट)/,
  /(?:modifier|changer|d[ée]finir|r[ée]gler|mettre(?:\s+[àa]\s+jour)?)\s+(?:mon\s+|le\s+)?solde\s+(?:[àa]|sur)\s*([\d.,]+)/i,
];
function matchSetBalanceCommand(rawText) {
  for (const re of SET_BALANCE_PATTERNS) {
    const m = rawText.match(re);
    if (m) {
      const val = parseFloat(m[1].replace(",", "."));
      if (!isNaN(val) && val >= 0) return val;
    }
  }
  return null;
}

// Riconosce frasi tipo "era 25 non 20" / "it was 25 not 20" / "correggi a 25" per correggere
// SOLO L'IMPORTO dell'ultima operazione registrata (tipo e categoria restano quelli originali).
// Come SET_BALANCE_PATTERNS: riconoscimento rigido di frasi comuni, non vera comprensione del
// linguaggio - frasi più creative passano comunque dal fallback AI (che conosce la stessa idea).
const CORRECT_LAST_PATTERNS = [
  // "era/erano X" da solo è troppo generico (es. "c'era 25 euro nel portafoglio"):
  // richiedo che dopo "non"/"invece di" (e gli equivalenti nelle altre lingue) ci sia un SECONDO NUMERO,
  // come nell'esempio reale "erano 25 non 20": così "era 25 e non ricordo" non corregge nulla.
  // (il rumeno "era" è tolto: coincideva con l'italiano e dava falsi positivi)
  /\b(?:era|erano)\s+([\d.,]+)\s*(?:€|eur)?\s*(?:e\s+)?(?:non|invece\s+di)\s+[\d.,]*\d/i,
  /\bcorregg(?:i|imi|ere)\b(?:\s+l['’]ultim[ao])?(?:\s+(?:spesa|entrata|operazione|transazione|movimento))?\s*(?:a\s+)?([\d.,]+)/i,
  /\bit\s+was\s+([\d.,]+)\s*(?:€|eur|\$)?\s*,?\s*not\s+[€$]?\s*[\d.,]*\d/i,
  /\bcorrect\s+(?:that|it|the\s+last\s+(?:expense|income|transaction))?\s*to\s+([\d.,]+)/i,
  /\ba\s+fost\s+([\d.,]+)\s*(?:lei|ron|eur|€)?\s*,?\s*(?:nu|în\s+loc\s+de)\s+[\d.,]*\d/i,
  /corecteaz[ăa]\w*.*?([\d.,]+)/i,
  /(?:^|\s)было\s+([\d.,]+).*?(?:^|\s)а\s+не\s+[\d.,]*\d/i,
  /исправ\w*.*?([\d.,]+)/i,
  /应该是\s*([\d.,]+).*?不是\s*[\d.,]*\d/,
  /改成\s*([\d.,]+)/,
  /纠正.*?([\d.,]+)/,
  // spagnolo e portoghese: come per le altre lingue, dopo "no"/"não" ci vuole un secondo numero
  /\b(?:era|eran|fue)\s+([\d.,]+)\s*(?:€|eur|euros?)?\s*,?\s*(?:y\s+)?(?:no|en\s+vez\s+de|en\s+lugar\s+de)\s+[\d.,]*\d/i,
  /\bcorrig(?:e|eme|ir)\b(?:\s+(?:la|el)\s+[uú]ltim[oa])?(?:\s+(?:gasto|ingreso|operaci[oó]n|transacci[oó]n|movimiento))?\s*(?:a|en|por)?\s*([\d.,]+)/i,
  /\b(?:era|eram|foi)\s+([\d.,]+)\s*(?:€|eur|euros?|reais)?\s*,?\s*(?:e\s+)?(?:n[ãa]o|em\s+vez\s+de|em\s+lugar\s+de)\s+[\d.,]*\d/i,
  /\b(?:corrija|corrige|corrigir)\b(?:\s+(?:a|o)\s+[uú]ltim[ao])?(?:\s+(?:despesa|receita|opera[cç][ãa]o|transa[cç][ãa]o|lan[cç]amento))?\s*(?:para|em|por)?\s*([\d.,]+)/i,
  // giapponese: "25じゃなくて20" = non 25 ma 20 (vale il SECONDO numero); "25円に訂正" (non quando c'è 残高 davanti: è il comando saldo)
  /[\d.,]+\s*円?\s*(?:じゃなくて|ではなくて|じゃなく|ではなく|でなくて)\s*([\d.,]*\d)/,
  /(?<!残高を?\s*)(?<![\d.,])([\d.,]*\d)\s*円?\s*に(?:訂正|修正|直し|変更)/,
  // hindi: "500 नहीं 600" = non 500 ma 600 (vale il SECONDO numero); "सुधारें 600"; "600 में सुधारें"
  /[\d.,]+\s*(?:रुपये|रुपए|रु|₹)?\s*(?:नहीं|नही)\s*,?\s*([\d.,]*\d)/,
  /(?:सुधारें|सुधारो|सुधार\s*करें|ठीक\s*करें)\s*(?:के\s*)?(?:₹\s*)?([\d.,]+)/,
  /(?<!बैलेंस\s*)(?<![\d.,])([\d.,]*\d)\s*(?:रुपये|रुपए|रु|₹)?\s*(?:में|पर)?\s*(?:सुधार|ठीक\s*कर)/,
  // francese: "c'était 25 et pas 20" (vale il PRIMO numero); "corrige à 25"
  /\b(?:c['’]?[ée]tait|[ée]tait|[ée]taient)\s+([\d.,]+)\s*(?:€|eur|euros?)?\s*,?\s*(?:et\s+)?(?:pas|non|plut[oô]t\s+que|au\s+lieu\s+de)\s+(?:de\s+)?[\d.,]*\d/i,
  /\bcorrig(?:e|er|ez)\b(?:\s+(?:la|le)\s+derni[eè]re?)?(?:\s+(?:d[ée]pense|revenu|op[ée]ration|transaction|mouvement))?\s*(?:[àa]|en|pour)?\s*([\d.,]+)/i,
];
// "annulla" / "undo" / "annulla l'ultima spesa" ...: SOLO se il messaggio intero è il comando
// (ancorato ^...$), così non scatta mai per sbaglio dentro una frase normale.
// Niente \w per russo (in JS non copre il cirillico): uso intervalli espliciti.
const UNDO_LAST_PATTERNS = [
  /^\s*annulla(?:\s+(?:l['’]\s*)?(?:ultima|ultimo))?(?:\s+(?:spesa|entrata|operazione|transazione|movimento))?\s*[.!]*\s*$/i,
  /^\s*(?:cancella|elimina|togli|rimuovi)\s+(?:l['’]\s*)?(?:ultima|ultimo)(?:\s+(?:spesa|entrata|operazione|transazione|movimento))?\s*[.!]*\s*$/i,
  /^\s*undo(?:\s+(?:that|it|last|the\s+last))?(?:\s+(?:expense|income|transaction|operation))?\s*[.!]*\s*$/i,
  /^\s*(?:cancel|delete|remove)\s+(?:the\s+)?last(?:\s+(?:expense|income|transaction|operation))?\s*[.!]*\s*$/i,
  /^\s*anuleaz[ăa](?:\s+ultima)?(?:\s+(?:cheltuial[ăa]|venit|opera[țt]iune|tranzac[țt]ie))?\s*[.!]*\s*$/i,
  /^\s*отмен[а-яё]*(?:\s+послед[а-яё]*)?(?:\s+(?:расход|доход|операци[а-яё]*|транзакци[а-яё]*))?\s*[.!]*\s*$/i,
  /^\s*(?:撤销|撤回|取消)(?:上一笔|最后一笔|上一次)?(?:操作|交易|支出|收入)?\s*[。.!！]*\s*$/,
  /^\s*(?:deshacer|deshaz|anular|anula|cancelar|cancela)(?:\s+(?:la\s+|el\s+)?[uú]ltim[oa])?(?:\s+(?:gasto|ingreso|operaci[oó]n|transacci[oó]n|movimiento))?\s*[.!¡]*\s*$/i,
  /^\s*(?:borra|borrar|elimina|eliminar|quita|quitar)\s+(?:la\s+|el\s+)?[uú]ltim[oa](?:\s+(?:gasto|ingreso|operaci[oó]n|transacci[oó]n|movimiento))?\s*[.!¡]*\s*$/i,
  /^\s*(?:desfazer|desfaça|desfaca|anular|anula|cancelar|cancela)(?:\s+(?:a\s+|o\s+)?[uú]ltim[ao])?(?:\s+(?:despesa|receita|opera[cç][ãa]o|transa[cç][ãa]o|lan[cç]amento))?\s*[.!]*\s*$/i,
  /^\s*(?:apague|apagar|exclua|excluir|remova|remover|tire|tirar)\s+(?:a\s+|o\s+)?[uú]ltim[ao](?:\s+(?:despesa|receita|opera[cç][ãa]o|transa[cç][ãa]o|lan[cç]amento))?\s*[.!]*\s*$/i,
  /^\s*(?:(?:直前|最後|さっき)の(?:操作|取引|支出|収入|入力)?を?)?(?:取り消し|取消|取り消す|削除|元に戻|アンドゥ)(?:て|てください|して|してください|す)?\s*[。.!！]*\s*$/,
  /^\s*(?:(?:आखिरी|आखरी|अंतिम|पिछला|पिछली)\s*(?:खर्च|आमदनी|कमाई|एंट्री|लेन-?देन|ट्रांजैक्शन)?\s*)?(?:पूर्ववत|रद्द|हटाएं|हटाओ|मिटाएं|मिटाओ|हटा\s*दो|वापस\s*लें)(?:\s*(?:करें|करो|कीजिए|कर\s*दो))?\s*[।.!]*\s*$/,
  /^\s*(?:annuler|annule|annulez|d[ée]faire|d[ée]fais|d[ée]faites)(?:\s+(?:la|le)\s+derni[eè]re?)?(?:\s+(?:d[ée]pense|revenu|op[ée]ration|transaction|mouvement|saisie))?\s*[.!]*\s*$/i,
  /^\s*(?:supprimer|supprime|supprimez|effacer|efface|effacez)\s+(?:la|le)\s+derni[eè]re?(?:\s+(?:d[ée]pense|revenu|op[ée]ration|transaction|mouvement|saisie))?\s*[.!]*\s*$/i,
];
function matchUndoLastCommand(rawText) {
  return UNDO_LAST_PATTERNS.some((re) => re.test(rawText));
}

function matchCorrectLastCommand(rawText) {
  for (const re of CORRECT_LAST_PATTERNS) {
    const m = rawText.match(re);
    if (m) {
      const val = parseFloat(m[1].replace(",", "."));
      if (!isNaN(val) && val > 0) return val;
    }
  }
  return null;
}

function localParseMessage(rawText, account, lang) {
  const tr = T[lang] || T.it;
  const text = normalizeText(rawText.trim());
  if (!text) return { kind: "unrecognized" };

  // 1) quanto ho speso/guadagnato...?
  const isSpentQuery = matchAny(text, SPENT_QUERY_WORDS);
  const isEarnedQuery = matchAny(text, EARNED_QUERY_WORDS);
  if (isSpentQuery || isEarnedQuery) {
    const period = detectPeriod(text);
    const catId = detectCategory(text, account.categories, account.learnedTerms);
    const type = isSpentQuery ? "spesa" : "entrata";
    const total = account.transactions
      .filter((tx) => tx.type === type)
      .filter((tx) => inPeriod(tx.date, period))
      .filter((tx) => !catId || normalizeText(tx.category) === normalizeText(account.categories[catId]?.label || ""))
      .reduce((s, tx) => s + tx.amount, 0);
    const periodLabel = period ? tr.periods[period] : tr.periods.total;
    const catLabel = catId ? account.categories[catId].label : "";
    return { kind: "answer", text: isSpentQuery ? tr.spentAnswer(catLabel, total, periodLabel, account.currency) : tr.earnedAnswer(catLabel, total, periodLabel, account.currency) };
  }

  // 2) saldo (totale o di una categoria specifica)
  const hasBalanceWord = matchAnyWhole(text, BALANCE_WORDS) || matchAnyWhole(text, MONEY_WORDS);
  const asksHowMuch = text.includes("quant") || text.includes("what") || text.includes("care") || text.includes("qual") || text.includes("cual") || text.includes("cuant") || text.includes("いくら") || text.includes("कितन") || text.includes("combien") || matchWholeWord(text, "quel") || matchWholeWord(text, "quelle") || text.includes("どれくらい") || text.includes("どのくらい") || text.includes("どれぐらい") || text.includes("どのぐらい") || matchWholeWord(text, "cat");
  if (hasBalanceWord && asksHowMuch) {
    const catId = detectCategory(text, account.categories, account.learnedTerms);
    if (catId) {
      return { kind: "answer", text: tr.categoryBalanceAnswer(account.categories[catId].balance, account.categories[catId].label, account.currency) };
    }
    return { kind: "answer", text: tr.balanceAnswer(account.name, account.totalBalance, account.currency) };
  }

  // 3) registrazione transazione
  return parseTransactionOnly(rawText, account);
}

// Suggerimenti per capire cosa intende l'utente quando insegna una parola ("vinto=guadagno"): usati da App.jsx.
const INCOME_HINTS = ["entrata", "guadagno", "reddito", "income", "venit", "castig", "доход", "заработ", "收入", "赚", "ingreso", "ganancia", "ganho", "receita", "renda", "稼", "もらっ", "आमदनी", "कमाई", "आय", "कमाया", "revenu", "gain", "salaire"];
const EXPENSE_HINTS = ["spesa", "uscita", "expense", "cheltuial", "расход", "支出", "花", "gasto", "egreso", "despesa", "使", "払", "買", "खर्च", "व्यय", "खरीद", "depense", "frais"];

export { INCOME_HINTS, EXPENSE_HINTS, extractLearnableWords, normalizeSubunits, parseTeachCommand, matchAny, INCOME_WORDS, normalizeText, EXPENSE_WORDS, matchSetBalanceCommand, matchCorrectLastCommand, matchUndoLastCommand, matchDueListCommand, parseDueCommand, splitCompoundSegments, parseTransactionOnly, localParseMessage };
