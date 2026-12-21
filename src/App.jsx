import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Plus, Trash2, Wallet, Send, Mic, MicOff, Camera, X, Check, ArrowLeftRight,
  Settings, MessageCircle, LayoutGrid, History, ChevronDown, ChevronRight, ChevronLeft, Palette, TrendingUp, TrendingDown, Volume2, Copy, Cloud, RefreshCw, KeyRound, Languages, Tag, Repeat, Shield, Type, Maximize2, Download, Table, FileText, Bell, RotateCcw, Archive, ChevronUp, Calendar, Pencil, Target, PlayCircle, Lock,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, LineChart, Line, ReferenceLine, CartesianGrid } from "recharts";
import { scanReceiptWithTesseract } from "./receiptOcr";
import { LEGAL_TEXT, LEGAL_VERSION } from "./legalText.jsx";
import { CURRENCIES, CURRENCY_MAIN, currencyDisplayName, currencyGroups, currency } from "./currencies.jsx";
import { todayISO, pad2, localTodayISO, isoParts, partsISO, daysInMonth, isValidYMD, addDaysISO, daysBetweenISO } from "./dateUtils.jsx";
import { STT_LANG, TTS_LANG, COMMA_DECIMAL_LANGS, TIP_LANGS, PUSH_LANGS, OCR_LANGS, LEGAL_LANGS, pickLang, DEFAULT_CATEGORY_LABELS, INITIAL_BALANCE_LABEL, DUE_LOCALES, LANGUAGES, LANGUAGE_NAMES_FOR_AI, T, UI, TOUR_STEPS } from "./i18n.jsx";
import { INCOME_HINTS, EXPENSE_HINTS, extractLearnableWords, normalizeSubunits, parseTeachCommand, matchAny, INCOME_WORDS, normalizeText, EXPENSE_WORDS, matchSetBalanceCommand, matchCorrectLastCommand, matchUndoLastCommand, matchDueListCommand, parseDueCommand, splitCompoundSegments, parseTransactionOnly, localParseMessage } from "./chatParser.jsx";
import { getDailyTip } from "./dailyTips";
import { BUDGET_MAX_SHARE, localToday, periodFor, normalizePeriod, spentByCategory, capFor, hasBudget, budgetRows, validateItems, buildBudget, evaluateBudget } from "./budgetLogic";
import { LockScreen, LockSettings } from "./accountLock.jsx";
import { MODEL_PARAM, encodeModel, decodeModel, itemsFromAccount, planApply, applyPlan } from "./categoryModel";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// Icona "tre fulmini" per l'header: un fulmine grande al centro affiancato da due più piccoli, stessa forma ripetuta in scala diversa.
function LightningIcon({ size = 18, color = "currentColor" }) {
  const bolt = "13,2 3,14 12,14 11,22 21,10 12,10 13,2";
  return (
    <svg width={size * (40 / 24)} height={size} viewBox="0 0 40 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(0,6) scale(0.5)"><polygon points={bolt} fill={color} /></g>
      <g transform="translate(9.2,1.2) scale(0.9)"><polygon points={bolt} fill={color} /></g>
      <g transform="translate(28,6) scale(0.5)"><polygon points={bolt} fill={color} /></g>
    </svg>
  );
}

const ACCOUNTS_KEY = "finex:accounts";
const THEME_KEY = "finex:theme";
const CHAT_KEY = "finex:chat";
const SYNC_CODE_KEY = "finex:sync-code";
const LANGUAGE_KEY = "finex:language";
const LEGAL_ACCEPTED_KEY = "finex:legal-accepted";
const TEXT_SCALE_KEY = "finex:text-scale";
const TEXT_SCALE_OPTIONS = [1, 1.15, 1.3, 1.5, 1.75, 2];
const DAILY_RECAP_SEEN_KEY = "finex:daily-recap-seen";
const NOTIF_RECAP_ENABLED_KEY = "finex:notif-recap-enabled";
const NOTIF_RECAP_HOUR_KEY = "finex:notif-recap-hour";
const PUSH_HIDE_AMOUNTS_KEY = "finex:push-hide-amounts";
const PUSH_DUES_KEY = "finex:push-dues";
const PUSH_BUDGET_KEY = "finex:push-budget";
// Versione dell'app, mostrata in fondo al menu delle Impostazioni: serve a capire quale build gira sul telefono
// (l'app installata può tenere in cache una versione vecchia). Da aggiornare a ogni rilascio.
const APP_VERSION = "2026.12.21-a";
const fillTpl = (str, vars) => Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v), str);
// Chiave pubblica VAPID per le notifiche push (non è segreta; la privata sta solo nei segreti di Supabase).
const VAPID_PUBLIC_KEY = "BKHQiTELxMKhcohPqrGfjcEOPtsbPu1Dp9-bkzEkNdJtoDl2MYebXYQZ9MEHvLK456oprllimPVV9jWIi5YMbCc";
const NOTIF_TIP_ENABLED_KEY = "finex:notif-tip-enabled";
const NOTIF_TIP_SEEN_KEY = "finex:notif-tip-seen";

// ---- Supabase: sincronizzazione tra dispositivi tramite codice ----
const SUPABASE_URL = "https://vhlneufpkwzbuapwlmap.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_E3zzKC2RVcozmZunXXZ1Ow_nQRf6UOn";

function generateSyncCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // niente 0/O/1/I/L, per evitare ambiguità quando lo si trascrive
  const bytes = new Uint8Array(12);
  (window.crypto || window.msCrypto).getRandomValues(bytes);
  const part = (arr) => Array.from(arr, (b) => chars[b % chars.length]).join("");
  return `FNX-${part(bytes.slice(0, 4))}-${part(bytes.slice(4, 8))}-${part(bytes.slice(8, 12))}`;
}
async function supabaseGetWallet(code) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/finex_get_wallet`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    body: JSON.stringify({ p_code: code }),
  });
  if (!res.ok) throw new Error("sync fetch failed");
  return res.json();
}
async function supabaseSaveWallet(code, data) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/finex_save_wallet`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    body: JSON.stringify({ p_code: code, p_data: data }),
  });
  if (!res.ok) throw new Error("sync save failed");
}
async function supabaseRpc(fn, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${fn} failed`);
}

// ---- Notifiche push ----
function urlBase64ToUint8Array(b64) {
  const padded = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
// "ok" | "ios-install" (iPhone: serve l'app aggiunta alla Home) | "unsupported"
function getPushSupport() {
  try {
    const ua = navigator.userAgent || "";
    const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
    if (isIOS && !standalone) return "ios-install";
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
    return "ok";
  } catch {
    return "unsupported";
  }
}
async function detectBrave() {
  try { return !!(navigator.brave && (await navigator.brave.isBrave())); } catch { return false; }
}
// Invia (o aggiorna) l'iscrizione di questo dispositivo sul server, con le preferenze correnti.
async function savePushSubscription(sub, prefs) {
  const j = sub.toJSON();
  await supabaseRpc("finex_push_subscribe", {
    p_endpoint: j.endpoint,
    p_p256dh: j.keys.p256dh,
    p_auth: j.keys.auth,
    p_sync_code: prefs.syncCode,
    p_language: prefs.language,
    p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Rome",
    p_send_hour: prefs.hour,
    p_daily_summary: prefs.recap,
    p_hide_amounts: prefs.hide,
    p_account_id: prefs.accountId || null, // il conto di cui parlare in questo telefono (utile se più persone condividono un wallet)
    p_daily_dues: !!prefs.dues,
    p_daily_budget: !!prefs.budget,
  });
}

const DEFAULT_CATEGORIES = [
  { id: "cibo", label: "Cibo", pct: 25, color: "#F0B429" },
  { id: "casa", label: "Casa", pct: 20, color: "#E85D4A" },
  { id: "trasporti", label: "Trasporti", pct: 15, color: "#4E7FFF" },
  { id: "svago", label: "Svago", pct: 15, color: "#B57EDC" },
  { id: "salute", label: "Salute", pct: 10, color: "#00C2A8" },
  { id: "risparmi", label: "Risparmi", pct: 10, color: "#2ECC71" },
  { id: "altro", label: "Altro", pct: 5, color: "#8891A5" },
];


const THEMES = {
  indaco: { name: "Indaco", accent: "#00C2A8", accent2: "#E8C77A", bg: "#10142A", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(0,194,168,0.10), transparent), #10142A" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  ambra: { name: "Ambra", accent: "#F0B429", accent2: "#B3261E", bg: "#1B140A", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(240,180,41,0.10), transparent), #1B140A" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  ametista: { name: "Ametista", accent: "#B57EDC", accent2: "#E0C3FF", bg: "#161029", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(181,126,220,0.10), transparent), #161029" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  oceano: { name: "Oceano", accent: "#4E9FFF", accent2: "#2ECC71", bg: "#0B1626", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(78,159,255,0.10), transparent), #0B1626" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  rubino: { name: "Rubino", accent: "#C81E4A", accent2: "#FF6FA5", bg: "#1A0B12", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(200,30,74,0.14), transparent), #1A0B12" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  arancione: { name: "Arancione", accent: "#FF8A3D", accent2: "#FFFFFF", bg: "#1E140A", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(255,138,61,0.14), transparent), #1E140A" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  smeraldo: { name: "Smeraldo", accent: "#1FA97E", accent2: "#A8E6C1", bg: "#081C16", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(31,169,126,0.14), transparent), #081C16" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  cobalto: { name: "Cobalto", accent: "#3D6BFF", accent2: "#D7E3FF", bg: "#0A1030", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(61,107,255,0.14), transparent), #0A1030" , isLight: false, surface: "#1B2035", surfaceBorder: "#262C42", surfaceAlt: "#20263D", surfaceAltBorder: "#2C3350", surfaceRow: "#161B30", surfaceDeep: "#0E1224", modalBg: "#12162A", modalBorder: "#232945", textStrong: "#E9ECF5", textPrimary: "#C6CCDB", textMuted: "#9AA3B8", onAccent: "#0A0D1A" },
  biancoenero: { name: "Bianco e Nero", isLight: true, accent: "#111111", accent2: "#5B5B5B", bg: "#FFFFFF", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(0,0,0,0.05), transparent), #FFFFFF", surface: "#F2F2F2", surfaceBorder: "#DCDCDC", surfaceAlt: "#EAEAEA", surfaceAltBorder: "#D0D0D0", surfaceRow: "#F5F5F5", surfaceDeep: "#EDEDED", modalBg: "#FFFFFF", modalBorder: "#E0E0E0", textStrong: "#111111", textPrimary: "#2B2B2B", textMuted: "#767676", onAccent: "#FFFFFF" },
  verdechiaro: { name: "Verde Chiaro", isLight: true, accent: "#3FAE73", accent2: "#8FD9AE", bg: "#FFFFFF", bgGrad: "radial-gradient(ellipse 900px 500px at 50% -10%, rgba(63,174,115,0.12), transparent), #FFFFFF", surface: "#F1FBF5", surfaceBorder: "#D3EEDD", surfaceAlt: "#E7F8EE", surfaceAltBorder: "#C9E9D4", surfaceRow: "#F5FCF8", surfaceDeep: "#E9F7EF", modalBg: "#FFFFFF", modalBorder: "#D8EFE0", textStrong: "#123322", textPrimary: "#294B3A", textMuted: "#6C8D7B", onAccent: "#FFFFFF" },
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Fallback AI: se il parser locale non capisce un messaggio, si poteva chiederlo all'AI.
// Per ora è DISATTIVATO: nessun testo dell'utente lascia il dispositivo verso servizi AI, e la
// Privacy Policy (che non cita servizi AI) resta coerente con il comportamento reale.
// Per riattivarlo un giorno: (1) mettere true; (2) NON chiamare api.anthropic.com direttamente dal
// browser con una chiave — serve prima una funzione server (es. Vercel) che custodisca la chiave
// e faccia da intermediario; (3) aggiornare Privacy Policy e Termini citando il fornitore AI.
const AI_FALLBACK_ENABLED = false;

// Spende da una categoria specifica. Se non ha abbastanza saldo, la porta esattamente
// a 0 (mai sotto) e distribuisce la parte mancante sulle ALTRE categorie che hanno ancora
// saldo positivo, in proporzione alle loro percentuali. Se anche una di queste non basta,
// si ferma a 0 a sua volta e il resto continua a scaricarsi su quelle ancora "in vita" —
// così nessuna categoria scende mai sotto zero singolarmente, il "buco" si condivide a
// cascata su tutto il budget rimasto. Il saldo TOTALE del conto (gestito altrove) scala
// sempre della cifra esatta spesa, indipendentemente da come si distribuisce qui dentro.
function spendFromCategory(acc, category, amount) {
  const cat = acc.categories[category];
  let remaining = amount;
  const breakdown = {}; // { categoryId: quanto è stato prelevato esattamente da lì }
  const take = (c, v) => { breakdown[c] = (breakdown[c] || 0) + v; };

  const useDirect = Math.min(Math.max(cat.balance, 0), remaining);
  cat.balance -= useDirect;
  remaining -= useDirect;
  if (useDirect > 0) take(category, useDirect);
  if (remaining <= 0.0001) return breakdown;

  let pool = Object.keys(acc.categories).filter((c) => c !== category && acc.categories[c].balance > 0);
  while (remaining > 0.0001 && pool.length > 0) {
    const totalPct = pool.reduce((s, c) => s + (acc.categories[c].pct || 0), 0);
    let absorbedThisRound = 0;
    const emptied = [];
    pool.forEach((c) => {
      const weight = totalPct > 0 ? acc.categories[c].pct / totalPct : 1 / pool.length;
      const share = remaining * weight;
      const target = acc.categories[c];
      if (target.balance >= share) {
        target.balance -= share;
        absorbedThisRound += share;
        take(c, share);
      } else {
        absorbedThisRound += target.balance;
        take(c, target.balance);
        target.balance = 0;
        emptied.push(c);
      }
    });
    remaining -= absorbedThisRound;
    if (emptied.length === 0) break; // tutto assorbito in questo giro, nessuno si è azzerato
    pool = pool.filter((c) => !emptied.includes(c));
  }
  // se resta ancora un'eccedenza dopo aver azzerato proprio tutte le categorie,
  // non c'è più nulla da fare a livello di suddivisione interna: il saldo totale
  // del conto (calcolato a parte) riflette comunque per intero la spesa reale.
  return breakdown;
}

function newAccount(name, initialBalance, currencyCode, lang = "it") {
  const cats = {};
  const labels = DEFAULT_CATEGORY_LABELS[lang] || DEFAULT_CATEGORY_LABELS.it;
  DEFAULT_CATEGORIES.forEach((c) => {
    cats[c.id] = { label: labels[c.id] || c.label, pct: c.pct, color: c.color, balance: (initialBalance * c.pct) / 100 };
  });
  return {
    id: uid(),
    name,
    currency: currencyCode || "EUR",
    totalBalance: initialBalance,
    categories: cats,
    recurring: [],
    dues: [], // scadenze e debiti a rate (vedi "Scadenze e debiti")
    learnedTerms: {}, // parole imparate dalle scelte manuali dell'utente: { parola: categoryId }
    customTypeWords: {}, // parole insegnate esplicitamente dall'utente (es. "vinto=guadagno"): { parola: "entrata"|"spesa" }
    transactions: initialBalance
      ? [{ id: uid(), type: "init", amount: initialBalance, category: INITIAL_BALANCE_LABEL[lang] || INITIAL_BALANCE_LABEL.it, note: "", date: todayISO() }]
      : [],
  };
}

function applyTransaction(account, { transactionType, amount, category, note }) {
  const acc = JSON.parse(JSON.stringify(account));
  const cats = category === "TUTTE" ? Object.keys(acc.categories) : [category];
  const validCats = cats.filter((c) => acc.categories[c]);
  if (validCats.length === 0) return { acc: account, ok: false };

  let breakdown; // { categoryId: variazione esatta applicata a quella categoria } - serve per annullare/correggere con precisione
  if (category === "TUTTE") {
    // Normalize by the ACTUAL sum of the percentages (not an assumed 100),
    // so the split across categories always adds up exactly to `amount`
    // even if the user's percentages don't total 100%.
    breakdown = {};
    const totalPct = validCats.reduce((s, c) => s + (acc.categories[c].pct || 0), 0);
    validCats.forEach((c) => {
      const weight = totalPct > 0 ? acc.categories[c].pct / totalPct : 1 / validCats.length;
      const share = amount * weight;
      const delta = transactionType === "spesa" ? -share : share;
      acc.categories[c].balance += delta;
      breakdown[c] = delta;
    });
  } else if (transactionType === "spesa") {
    const spent = spendFromCategory(acc, category, amount);
    breakdown = {};
    Object.entries(spent).forEach(([c, v]) => { breakdown[c] = -v; }); // negativo: è stato tolto
  } else {
    acc.categories[category].balance += amount;
    breakdown = { [category]: amount };
  }
  acc.totalBalance += transactionType === "spesa" ? -amount : amount;
  acc.transactions.unshift({
    id: uid(), type: transactionType, amount, category: category === "TUTTE" ? "Tutte le categorie" : acc.categories[category].label, note: note || "", date: todayISO(), currency: account.currency, breakdown,
    rawCategory: category, // "cibo", "TUTTE", ecc. - la chiave vera, non l'etichetta: serve per correggere/ripetere con la stessa categoria senza doverla indovinare dal breakdown (che ha più chiavi anche per una categoria sola, se è sfordata in cascata su altre)
  });
  return { acc, ok: true };
}

// Annulla con esattezza l'ULTIMA transazione registrata (deve essere la più recente,
// nulla deve essere successo dopo): usa il breakdown salvato per restituire esattamente
// quanto preso/dato a ogni categoria, invece di indovinare. Transazioni "init" non si annullano.
function undoLastTransaction(account) {
  const last = account.transactions[0];
  if (!last || last.type === "init") return { acc: account, ok: false, removed: null };
  const acc = JSON.parse(JSON.stringify(account));
  const [removed] = acc.transactions.splice(0, 1);
  if (removed.breakdown) {
    Object.entries(removed.breakdown).forEach(([c, delta]) => {
      if (acc.categories[c]) acc.categories[c].balance -= delta;
    });
  }
  acc.totalBalance -= removed.type === "spesa" ? -removed.amount : removed.amount;
  if (removed.dueRestore) {
    // il pagamento annullato apparteneva a una scadenza: la rimetto com'era prima di toccare "Pagato"
    const r = removed.dueRestore;
    acc.dues = (acc.dues || []).filter((d) => d.id !== r.id).concat([r]);
  }
  return { acc, ok: true, removed };
}

// Controllo leggero (nessuna copia dei dati) per sapere se l'ultima operazione del conto si può annullare:
// "ok" | "none" (niente da annullare) | "noDetails" (operazione vecchia, senza breakdown)
// | "pairBlocked" (trasferimento: nell'altro conto sono state registrate altre operazioni dopo).
function undoCheck(accounts, accountId) {
  const account = accounts[accountId];
  const last = account && account.transactions[0];
  if (!last || last.type === "init") return "none";
  if (!last.breakdown) return "noDetails";
  if (last.transferId) {
    const holder = Object.entries(accounts).find(([id, a]) => id !== accountId && a.transactions.some((tx) => tx.transferId === last.transferId));
    if (holder && holder[1].transactions[0].transferId !== last.transferId) return "pairBlocked";
    if (holder && !holder[1].transactions[0].breakdown) return "noDetails";
  }
  return "ok";
}

// Annulla l'ultima operazione del conto attivo. Se è un trasferimento, annulla anche
// la transazione gemella nell'altro conto (stesso transferId), così i due conti restano coerenti.
function undoLastOperation(accounts, accountId) {
  const reason = undoCheck(accounts, accountId);
  if (reason !== "ok") return { ok: false, reason };
  const last = accounts[accountId].transactions[0];
  const { acc, ok, removed } = undoLastTransaction(accounts[accountId]);
  if (!ok) return { ok: false, reason: "none" };
  const next = { ...accounts, [accountId]: acc };
  if (last.transferId) {
    const holder = Object.entries(accounts).find(([id, a]) => id !== accountId && a.transactions.some((tx) => tx.transferId === last.transferId));
    if (holder) {
      const { acc: otherAcc, ok: ok2 } = undoLastTransaction(holder[1]);
      if (ok2) next[holder[0]] = otherAcc;
    }
  }
  return { ok: true, accounts: next, removed, account: acc };
}

// Corregge SOLO l'importo dell'ultima transazione (tipo, categoria e nota restano uguali):
// annulla con esattezza l'originale, poi ri-applica con il nuovo importo, così eventuali
// sforamenti/cascate sulle categorie si ricalcolano sempre in modo corretto da zero.
function correctLastTransactionAmount(account, newAmount) {
  const last0 = account.transactions[0];
  // senza breakdown (operazioni vecchie) o se è un trasferimento tra conti non si può correggere con precisione
  if (!last0 || !last0.breakdown || last0.transferId || last0.dueId) return { acc: account, ok: false, old: null };
  const { acc: undone, ok, removed } = undoLastTransaction(account);
  if (!ok || !(newAmount > 0)) return { acc: account, ok: false, old: null };
  const categoryKey = removed.rawCategory || "TUTTE";
  const { acc: redone, ok: ok2 } = applyTransaction(undone, {
    transactionType: removed.type, amount: newAmount, category: categoryKey, note: removed.note,
  });
  return ok2 ? { acc: redone, ok: true, old: removed } : { acc: account, ok: false, old: null };
}

// Prossima data di una scadenza ripetuta, ancorata al giorno originale (es. il 31 → ultimo giorno dei mesi più corti).
function nextDueDate(due, fromISO) {
  const { y, m } = isoParts(fromISO);
  const anchor = isoParts(due.anchor || due.date);
  if (due.repeat === "weekly") return addDaysISO(fromISO, 7);
  if (due.repeat === "yearly") {
    const ny = y + 1;
    return partsISO(ny, anchor.m, Math.min(anchor.d, daysInMonth(ny, anchor.m)));
  }
  let ny = y;
  let nm = m + 1;
  if (nm > 12) { nm = 1; ny += 1; }
  return partsISO(ny, nm, Math.min(anchor.d, daysInMonth(ny, nm)));
}

function formatDueDate(iso, lang, { weekday = false, year = false } = {}) {
  const { y, m, d } = isoParts(iso);
  try {
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(DUE_LOCALES[lang] || "it-IT", {
      timeZone: "UTC", weekday: weekday ? "long" : undefined, day: "numeric", month: "long", year: year ? "numeric" : undefined,
    });
  } catch {
    return iso;
  }
}
// "oggi" / "domani" / "tra 5 giorni" / "scaduta da 3 giorni"
function dueWhenText(days, tr) {
  if (days < 0) return tr.duesOverdue(-days);
  if (days === 0) return tr.duesToday;
  if (days === 1) return tr.duesTomorrow;
  return tr.duesInDays(days);
}
// Scadute + quelle entro la finestra indicata, in ordine di data.
function upcomingDues(account, todayISO, windowDays = 14) {
  return (account.dues || [])
    .filter((d) => daysBetweenISO(todayISO, d.date) <= windowDays)
    .sort((a, b) => a.date.localeCompare(b.date));
}
// Debito a rate: quante ne restano (compresa quella in corso) e il totale approssimato.
function dueRate(due) {
  if (!due.installments) return null;
  const { total, paid } = due.installments;
  const left = total - paid;
  return { k: paid + 1, total, left, leftAmount: Math.round(left * due.amount * 100) / 100 };
}
function makeDue(fields) {
  if (!fields || !fields.label || !(fields.amount > 0) || !fields.date) return null;
  const p = isoParts(fields.date);
  if (!isValidYMD(p.y, p.m, p.d)) return null;
  let inst = null;
  if (fields.installments && fields.installments.total > 0) {
    inst = { total: Math.floor(fields.installments.total), paid: Math.max(0, Math.floor(fields.installments.paid || 0)) };
    if (inst.paid >= inst.total) return null;
  }
  let repeat = ["weekly", "monthly", "yearly"].includes(fields.repeat) ? fields.repeat : "none";
  if (inst && repeat === "none") repeat = "monthly";
  return {
    id: fields.id || uid(),
    label: String(fields.label).trim().slice(0, 60),
    amount: Math.round(fields.amount * 100) / 100,
    type: fields.type === "entrata" ? "entrata" : "spesa",
    category: fields.category || "", // "" = si sceglie al momento di pagare
    date: fields.date,
    anchor: fields.date,
    repeat,
    installments: inst,
    remindDays: 1, // per le notifiche (passo successivo)
  };
}
// Registra il pagamento e fa avanzare (o chiude) la scadenza. La transazione porta con sé lo stato precedente
// della scadenza (dueRestore), così "annulla" può rimetterla esattamente com'era.
function payDue(account, dueId, categoryOverride) {
  const due = (account.dues || []).find((d) => d.id === dueId);
  if (!due) return { acc: account, ok: false };
  const ownCat = due.category && (due.category === "TUTTE" || account.categories[due.category]) ? due.category : "";
  const category = ownCat || categoryOverride;
  if (!category || (category !== "TUTTE" && !account.categories[category])) return { acc: account, ok: false, needCategory: true };
  const snapshot = JSON.parse(JSON.stringify(due));
  const res = applyTransaction(account, { transactionType: due.type, amount: due.amount, category, note: due.label });
  if (!res.ok) return { acc: account, ok: false };
  const acc = res.acc;
  acc.transactions[0].dueId = due.id;
  acc.transactions[0].dueRestore = snapshot;
  let next = null;
  let cleared = false;
  if (due.installments) {
    const paid = due.installments.paid + 1;
    if (paid < due.installments.total) {
      next = { ...due, installments: { total: due.installments.total, paid }, date: nextDueDate({ ...due, repeat: due.repeat === "none" ? "monthly" : due.repeat }, due.date) };
    } else {
      cleared = true;
    }
  } else if (due.repeat !== "none") {
    next = { ...due, date: nextDueDate(due, due.date) };
  }
  acc.dues = (acc.dues || []).filter((d) => d.id !== due.id).concat(next ? [next] : []);
  return { acc, ok: true, due, nextDate: next ? next.date : null, cleared };
}



// ---- recurring income/expenses (stipendi, pagette, abbonamenti…) ----
const RECURRING_KINDS = { biglietto: "Biglietto/viaggio", abbonamento: "Abbonamento", altro: "Altro" };
// Prossima data di una ricorrenza, in giorni di calendario (calcolo UTC puro: il fuso orario non sposta mai il giorno).
// Le ricorrenze mensili/annuali restano ancorate al giorno della data di inizio (il 31 → ultimo giorno dei mesi corti).
function nextOccurrenceDate(rule, fromDate) {
  if (rule.frequency === "weekly") return addDaysISO(fromDate, 7);
  const { y, m } = isoParts(fromDate);
  const anchor = isoParts(rule.startDate);
  if (rule.frequency === "yearly") {
    const ny = y + 1;
    return partsISO(ny, anchor.m, Math.min(anchor.d, daysInMonth(ny, anchor.m)));
  }
  let ny = y;
  let nm = m + 1;
  if (nm > 12) { nm = 1; ny += 1; }
  return partsISO(ny, nm, Math.min(anchor.d, daysInMonth(ny, nm)));
}
// Le versioni precedenti, nei fusi a est di Greenwich, salvavano come "ultima applicata" il giorno PRIMA di quello vero
// (es. il 4 invece del 5). Se la data salvata + 1 giorno è proprio un giorno valido della ricorrenza, si usa quella:
// così non si salta né si duplica nessuna registrazione. Le date già giuste non cambiano.
function healLastApplied(rule, last) {
  if (!last || rule.frequency === "weekly") return last;
  const plus = addDaysISO(last, 1);
  const { m, d } = isoParts(plus);
  const anchor = isoParts(rule.startDate);
  const { y: py } = isoParts(plus);
  const expected = Math.min(anchor.d, daysInMonth(py, m));
  if (rule.frequency === "yearly") return m === anchor.m && d === expected ? plus : last;
  return d === expected ? plus : last;
}
function dueOccurrences(rule, todayStr) {
  const dates = [];
  let cursor = healLastApplied(rule, rule.lastAppliedDate);
  let next = cursor ? nextOccurrenceDate(rule, cursor) : rule.startDate;
  let guard = 0;
  while (next <= todayStr && guard < 60) {
    dates.push(next);
    cursor = next;
    next = nextOccurrenceDate(rule, cursor);
    guard++;
  }
  return dates;
}
function processRecurringForAccount(account, todayStr) {
  let acc = JSON.parse(JSON.stringify(account));
  if (!acc.recurring) acc.recurring = [];
  let changed = false;
  acc.recurring = acc.recurring.map((rule) => {
    const dates = dueOccurrences(rule, todayStr);
    if (dates.length === 0) return rule;
    changed = true;
    const txType = rule.transactionType || "entrata";
    dates.forEach((d) => {
      const cats = rule.category === "TUTTE" ? Object.keys(acc.categories) : [rule.category];
      const validCats = cats.filter((c) => acc.categories[c]);
      if (validCats.length === 0) return;
      const signedAmount = txType === "spesa" ? -rule.amount : rule.amount;
      if (rule.category === "TUTTE") {
        const totalPct = validCats.reduce((s, c) => s + (acc.categories[c].pct || 0), 0);
        validCats.forEach((c) => {
          const weight = totalPct > 0 ? acc.categories[c].pct / totalPct : 1 / validCats.length;
          acc.categories[c].balance += signedAmount * weight;
        });
      } else if (txType === "spesa") {
        spendFromCategory(acc, rule.category, rule.amount);
      } else {
        acc.categories[rule.category].balance += rule.amount;
      }
      acc.totalBalance += signedAmount;
      acc.transactions.unshift({
        id: uid(), type: txType,
        category: rule.category === "TUTTE" ? "Tutte le categorie" : acc.categories[rule.category]?.label || rule.category,
        amount: rule.amount,
        note: `Automatico · ${rule.kind ? RECURRING_KINDS[rule.kind] + " · " : ""}${rule.label}`,
        date: d,
      });
    });
    return { ...rule, lastAppliedDate: dates[dates.length - 1] };
  });
  return { acc, changed };
}
function processAllRecurring(accounts) {
  const todayStr = todayISO();
  let changed = false;
  const next = {};
  Object.values(accounts).forEach((a) => {
    const { acc, changed: c } = processRecurringForAccount(a, todayStr);
    next[a.id] = acc;
    if (c) changed = true;
  });
  return { accounts: next, changed };
}


function buildChatSystemPrompt(account, lang) {
  const catList = Object.entries(account.categories).map(([id, c]) => `${id} (${c.label}, ${c.pct}%)`).join(", ");
  const last = account.transactions[0];
  const lastInfo = last && last.type !== "init"
    ? `L'ultima operazione registrata è: ${last.type} di ${last.amount} su "${last.category}"${last.note ? ` (nota: ${last.note})` : ""}. Se l'utente sta chiaramente correggendo SOLO L'IMPORTO di questa operazione appena fatta (es. "era 25 non 20", "mi sono sbagliato, erano 15€", "correggilo a 30"), usa il formato correct_last. Se invece vuole registrare una NUOVA transazione (anche se simile alla precedente), usa transaction come sempre.`
    : `Non c'è nessuna operazione recente da poter correggere (il conto non ha ancora transazioni, a parte eventualmente il saldo iniziale).`;

  return `IMPORTANT: Always write every user-facing text field ("text", "question", "note") in ${LANGUAGE_NAMES_FOR_AI[lang] || "Italian"}, regardless of what language the user writes in.

Sei l'assistente finanziario di Finbar. Account attivo: "${account.name}", saldo €${account.totalBalance.toFixed(2)}.
Categorie disponibili: ${catList}. Puoi usare "TUTTE" come categoria per dividere un importo su tutte in base alle percentuali.

${lastInfo}

Analizza il messaggio dell'utente e rispondi SEMPRE E SOLO con un JSON su una riga, in uno di questi 4 formati:
- Transazione riconosciuta: {"type":"transaction","amount":10,"category":"cibo","transactionType":"spesa","note":"breve nota opzionale"}
- Correzione SOLO dell'importo dell'ultima operazione (vedi sopra): {"type":"correct_last","amount":25}
- Manca un dettaglio essenziale: {"type":"question","question":"testo della domanda"}
- Chiacchiera, domanda generica, richiesta di analisi: {"type":"response","text":"testo della risposta"}

Non inventare mai importi o categorie non menzionati dall'utente. "transactionType" è "spesa" o "entrata" (usa sempre questi due valori interni, indipendentemente dalla lingua di risposta). Usa correct_last SOLO quando è chiarissimo che l'utente si riferisce all'ultima operazione appena fatta, non a transazioni più vecchie.`;
}

function buildReceiptPrompt(account, lang) {
  const catList = Object.entries(account.categories).map(([id, c]) => `${id} (${c.label})`).join(", ");
  return `IMPORTANT: Write the "note" field in ${LANGUAGE_NAMES_FOR_AI[lang] || "Italian"}.

Analizza l'immagine di uno scontrino o ricevuta. Estrai UNA transazione. Categorie disponibili: ${catList}.
Rispondi SOLO con JSON su una riga: {"amount":12.5,"category":"cibo","note":"nome negozio o breve descrizione","transactionType":"spesa"}
Se non riesci a leggere un importo con certezza, rispondi {"error":"breve motivo"}. Non inventare mai dati che non vedi nell'immagine.`;
}




export default function Finbar() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState({});
  const [activeId, setActiveId] = useState(null);
  const [themeKey, setThemeKey] = useState("indaco");
  const [textScale, setTextScale] = useState(1);
  const [recapSeen, setRecapSeen] = useState({});
  const [dailyRecap, setDailyRecap] = useState(null);
  const [recapEnabled, setRecapEnabled] = useState(true);
  const [recapMinHour, setRecapMinHour] = useState(8);
  const [tipEnabled, setTipEnabled] = useState(true);
  const [tipSeen, setTipSeen] = useState({});
  const [tab, setTab] = useState("dash");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [pendingReceipt, setPendingReceipt] = useState(null);
  const [pendingCategoryChoice, setPendingCategoryChoice] = useState(null);
  const [showAccountSwitcher, setShowAccountSwitcher] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showNewAccount, setShowNewAccount] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [newAccountMode, setNewAccountMode] = useState("create"); // "create" | "restore"
  const [error, setError] = useState(null);
  const [syncCode, setSyncCode] = useState(null);
  const [syncStatus, setSyncStatus] = useState("idle"); // idle | syncing | synced | error
  const [copied, setCopied] = useState(false);
  const [restoreInput, setRestoreInput] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState(null);
  const [currencyConverting, setCurrencyConverting] = useState(false);
  const [currencyError, setCurrencyError] = useState(null);
  const [appLanguage, setAppLanguage] = useState("it");
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [showLegalGate, setShowLegalGate] = useState(false);
  const [legalIsUpdate, setLegalIsUpdate] = useState(false); // true = li aveva già accettati in una versione precedente
  const [legalGateTab, setLegalGateTab] = useState("privacy");
  const [tourStep, setTourStep] = useState(null); // null = tour non attivo
  const tourDirRef = useRef(1); // 1 = si va avanti, -1 = si torna indietro (serve a saltare nella direzione giusta i passi senza elemento)
  const [tourRect, setTourRect] = useState(null);
  const tourBalanceRef = useRef(null);
  const tourPieRef = useRef(null);
  const tourCategoriesRef = useRef(null);
  const tourShareRef = useRef(null);
  const tourBudgetRef = useRef(null);
  const tourDuesRef = useRef(null);
  const tourNotifRef = useRef(null);
  const tourLockRef = useRef(null);
  const tourChatInputRef = useRef(null);
  const tourHistoryRef = useRef(null);
  const [legalGateChecked, setLegalGateChecked] = useState(false);
  const [settingsLegalTab, setSettingsLegalTab] = useState("privacy");
  // (rimosso: onboardingSeenRef, non più necessario — il tour riparte ad ogni creazione di conto)
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [catDraft, setCatDraft] = useState(null);
  const [catSaveError, setCatSaveError] = useState(null);
  const [modelDlg, setModelDlg] = useState(null); // dialogo copia/condividi/importa modello di categorie
  const [pendingModelCode, setPendingModelCode] = useState(null); // codice arrivato da un link ?modello=…
  const [currencyFilter, setCurrencyFilter] = useState("");
  const [unlockedId, setUnlockedId] = useState(null); // conto con password attualmente sbloccato (solo in memoria: a ogni apertura si richiede di nuovo)
  const hiddenAtRef = useRef(null);
  const [budgetAlerts, setBudgetAlerts] = useState([]); // avvisi di budget da mostrare nell'app
  const [budgetDraft, setBudgetDraft] = useState(null); // bozza della schermata Budget
  const [budgetErr, setBudgetErr] = useState(false);
  const [budgetSaved, setBudgetSaved] = useState(false);
  const [dayKey, setDayKey] = useState(localToday()); // cambia a mezzanotte: fa partire il controllo del nuovo periodo
  const [settingsSection, setSettingsSection] = useState(null);
  const [highlightedCatId, setHighlightedCatId] = useState(null);
  const [showUndoConfirm, setShowUndoConfirm] = useState(false);
  const [showArchived, setShowArchived] = useState(false); // mostra i messaggi archiviati della chat
  const [confirmDelArchived, setConfirmDelArchived] = useState(false); // primo tocco su "Elimina definitivamente"
  const [pushSupport, setPushSupport] = useState("ok"); // "ok" | "ios-install" | "unsupported"
  const [pushPermission, setPushPermission] = useState("default"); // permesso del browser
  const [pushOn, setPushOn] = useState(false); // questo dispositivo è iscritto alle notifiche
  const [pushHide, setPushHide] = useState(false); // nascondi gli importi nella notifica
  const [pushDues, setPushDues] = useState(false); // avvisi delle scadenze (oggi e domani) nella notifica
  const [pushBudget, setPushBudget] = useState(false); // avvisi del budget (soglie superate ieri) nella notifica
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState(null); // null | "brave" | "generic"
  const [showPushIntro, setShowPushIntro] = useState(false);
  const [braveBrowser, setBraveBrowser] = useState(false);
  const [showDiag, setShowDiag] = useState(false); // diagnostica delle freccette (tocca la versione in Impostazioni)
  const [editingDueId, setEditingDueId] = useState(null); // scadenza in modifica (Impostazioni → Scadenze)
  const [payDueTarget, setPayDueTarget] = useState(null); // scadenza che aspetta la scelta della categoria
  const [selectedMsgIdx, setSelectedMsgIdx] = useState(null); // indice (in messages) del messaggio toccato
  const [chatArrows, setChatArrows] = useState({ show: false, atTop: true, atBottom: true }); // freccette di scorrimento
  const arrowHideTimer = useRef(null);
  const chatScrollHandlerRef = useRef(null); // l'ultima versione di handleChatScroll, per gli ascolti globali
  const chatFindScrollerRef = useRef(null); // l'ultima versione di findChatScroller, per il controllo periodico
  const chatScrollElRef = useRef(null); // l'ultimo elemento visto scorrere nella chat
  const chatWrapRef = useRef(null); // contenitore della chat (messaggi + freccette)
  const arrowDiag = useRef({ scroll: 0, touch: 0, wheel: 0, poll: 0, ignored: 0, shown: 0, lastScroller: "-", lastPos: 0, lastMax: 0 }); // contatori per la diagnostica
  const arrowClickRef = useRef({ dir: null, timer: null });
  const ignoreScrollUntil = useRef(0); // scroll automatici (nuovo messaggio) non devono far apparire le freccette

  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  const t = THEMES[themeKey];
  const ui = UI[appLanguage] || UI.it;
  const trUI = T[appLanguage] || T.it; // stringhe di T usate direttamente nel JSX (undo)
  const account = accounts[activeId];
  // fs(px): applica il fattore di ingrandimento testo scelto in Impostazioni.
  // Tocca solo fontSize, mai spaziature/icone/layout, così la scala resta leggibile senza rompere la UI.
  const fs = (px) => Math.round(px * textScale * 10) / 10;

  // ---- load ----
  useEffect(() => {
    (async () => {
      try {
        const [a, th, c, sc, lg, la, ts, rs, ne, nh, te, tsn] = await Promise.allSettled([
          window.storage.get(ACCOUNTS_KEY, false),
          window.storage.get(THEME_KEY, false),
          window.storage.get(CHAT_KEY, false),
          window.storage.get(SYNC_CODE_KEY, false),
          window.storage.get(LANGUAGE_KEY, false),
          window.storage.get(LEGAL_ACCEPTED_KEY, false),
          window.storage.get(TEXT_SCALE_KEY, false),
          window.storage.get(DAILY_RECAP_SEEN_KEY, false),
          window.storage.get(NOTIF_RECAP_ENABLED_KEY, false),
          window.storage.get(NOTIF_RECAP_HOUR_KEY, false),
          window.storage.get(NOTIF_TIP_ENABLED_KEY, false),
          window.storage.get(NOTIF_TIP_SEEN_KEY, false),
        ]);
        let accs = {};
        let active = null;
        if (a.status === "fulfilled" && a.value) {
          const parsed = JSON.parse(a.value.value);
          accs = parsed.accounts || {};
          active = parsed.activeId || Object.keys(accs)[0] || null;
        }
        const { accounts: processed, changed } = processAllRecurring(accs);
        setAccounts(processed);
        setActiveId(active);
        if (changed) {
          try { await window.storage.set(ACCOUNTS_KEY, JSON.stringify({ accounts: processed, activeId: active }), false); } catch {}
        }
        setThemeKey(th.status === "fulfilled" && th.value ? th.value.value : "indaco");
        setTextScale(ts.status === "fulfilled" && ts.value ? Number(ts.value.value) : 1);
        try {
          setRecapSeen(rs.status === "fulfilled" && rs.value ? JSON.parse(rs.value.value) : {});
        } catch { setRecapSeen({}); }
        setRecapEnabled(ne.status === "fulfilled" && ne.value ? ne.value.value === "1" : true);
        setRecapMinHour(nh.status === "fulfilled" && nh.value ? Number(nh.value.value) : 8);
        setTipEnabled(te.status === "fulfilled" && te.value ? te.value.value === "1" : true);
        try {
          setTipSeen(tsn.status === "fulfilled" && tsn.value ? JSON.parse(tsn.value.value) : {});
        } catch { setTipSeen({}); }
        setMessages(c.status === "fulfilled" && c.value ? JSON.parse(c.value.value) : []);
        if (Object.keys(accs).length === 0) setShowNewAccount(true);

        // ---- lingua: se non è mai stata scelta, la chiediamo al primo avvio ----
        if (lg.status === "fulfilled" && lg.value) {
          setAppLanguage(lg.value.value);
        } else {
          setShowLanguagePicker(true);
        }

        // ---- codice di sincronizzazione: se non esiste, lo generiamo ora ----
        let code = sc.status === "fulfilled" && sc.value ? sc.value.value : null;
        if (!code) {
          code = generateSyncCode();
          try { await window.storage.set(SYNC_CODE_KEY, code, false); } catch {}
        }
        setSyncCode(code);
        // porta subito i dati su Supabase in background (non blocca l'interfaccia)
        supabaseSaveWallet(code, { accounts: processed, activeId: active }).then(
          () => setSyncStatus("synced"),
          () => setSyncStatus("error")
        );

        // ---- privacy/termini: mostrati solo finché non vengono accettati (il tour guidato
        // parte invece ad ogni creazione di conto, vedi createAccount) ----
        // si salva la VERSIONE dei testi accettata: se cambia (o se c'era il vecchio "1"), si chiede di accettare di nuovo
        const acceptedVersion = la.status === "fulfilled" && la.value ? la.value.value : null;
        if (acceptedVersion !== LEGAL_VERSION) {
          setShowLegalGate(true);
          setLegalIsUpdate(!!acceptedVersion);
        }
      } catch {
        setShowNewAccount(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setVoiceSupported(false); return; }
    const rec = new SR();
    rec.lang = STT_LANG[appLanguage] || "it-IT";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let text = "";
      for (let i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
      setInput(text);
    };
    rec.onstart = () => setListening(true);
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
  }, [appLanguage]);

  useEffect(() => {
    if (scrollRef.current) {
      ignoreScrollUntil.current = Date.now() + 200;
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      // se il contenitore non scorre da solo (scorre la pagina intera), porto in fondo la pagina: messaggi più recenti e campo di testo
      if (tab === "chat" && scrollRef.current.scrollHeight <= scrollRef.current.clientHeight + 2) {
        ignoreScrollUntil.current = Date.now() + 900; // lo scorrimento della pagina arriva in ritardo e non deve far comparire le freccette
        window.scrollTo(0, document.documentElement.scrollHeight);
      }
    }
  }, [messages, tab, pendingReceipt]);

  // Le freccette non devono dipendere da un solo segnale: ascolto in fase di cattura gli scorrimenti di QUALSIASI
  // elemento legato alla chat (o della pagina), più tocco e rotella, più un controllo periodico della posizione.
  useEffect(() => {
    if (tab !== "chat") return;
    const call = (src) => { if (chatScrollHandlerRef.current) chatScrollHandlerRef.current(src); };
    const onScrollAny = (e) => {
      const tgt = e.target;
      const page = document.scrollingElement || document.documentElement;
      const el = tgt === document || tgt === document.documentElement || tgt === document.body ? page : tgt;
      const wrap = chatWrapRef.current;
      const related = el === page || (el && el.nodeType === 1 && wrap && (wrap.contains(el) || el.contains(wrap)));
      if (!related) return;
      if (el.scrollHeight > el.clientHeight + 2) chatScrollElRef.current = el;
      call("scroll");
    };
    const onTouch = () => call("touch");
    const onWheel = () => call("wheel");
    window.addEventListener("scroll", onScrollAny, true);
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    let last = null;
    const timer = setInterval(() => {
      const find = chatFindScrollerRef.current;
      if (!find) return;
      const pos = find().scrollTop;
      if (last !== null && Math.abs(pos - last) > 1) call("poll");
      last = pos;
    }, 150);
    return () => {
      window.removeEventListener("scroll", onScrollAny, true);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("wheel", onWheel);
      clearInterval(timer);
    };
  }, [tab]);

  useEffect(() => {
    setShowArchived(false);
    setSelectedMsgIdx(null);
  }, [activeId]);

  useEffect(() => () => {
    clearTimeout(arrowHideTimer.current);
    clearTimeout(arrowClickRef.current.timer);
  }, []);

  // Notifiche push: stato iniziale (supporto, permesso, iscrizione esistente, preferenza "nascondi importi")
  useEffect(() => {
    setPushSupport(getPushSupport());
    if (typeof Notification !== "undefined") setPushPermission(Notification.permission);
    detectBrave().then(setBraveBrowser);
    (async () => {
      try {
        const r = await window.storage.get(PUSH_HIDE_AMOUNTS_KEY, false);
        if (r && r.value === "1") setPushHide(true);
      } catch {}
      try {
        const r = await window.storage.get(PUSH_DUES_KEY, false);
        if (r && r.value === "1") setPushDues(true);
      } catch {}
      try {
        const r = await window.storage.get(PUSH_BUDGET_KEY, false);
        if (r && r.value === "1") setPushBudget(true);
      } catch {}
      try {
        if (getPushSupport() === "ok" && Notification.permission === "granted") {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          setPushOn(!!sub);
        }
      } catch {}
    })();
  }, []);

  // Se le notifiche sono attive, tiene aggiornata l'iscrizione sul server (all'avvio e quando cambiano
  // lingua, orario, interruttori o codice di sincronizzazione). Se la sincronizzazione viene tolta, le spegne.
  useEffect(() => {
    if (loading || !pushOn) return;
    let cancelled = false;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (!sub || cancelled) return;
        if (!syncCode) {
          try { await supabaseRpc("finex_push_unsubscribe", { p_endpoint: sub.endpoint }); } catch {}
          await sub.unsubscribe();
          if (!cancelled) setPushOn(false);
          return;
        }
        await savePushSubscription(sub, { syncCode, language: pickLang(PUSH_LANGS, appLanguage), hour: recapMinHour, recap: recapEnabled, hide: pushHide, accountId: activeId, dues: pushDues, budget: pushBudget });
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [loading, pushOn, syncCode, appLanguage, recapMinHour, recapEnabled, pushHide, pushDues, pushBudget, activeId]);

  useEffect(() => {
    if (window.__finbarUpdateAvailable) setUpdateAvailable(true);
    const onNeedRefresh = () => setUpdateAvailable(true);
    window.addEventListener("finbar:need-refresh", onNeedRefresh);
    return () => window.removeEventListener("finbar:need-refresh", onNeedRefresh);
  }, []);
  // link di condivisione (?modello=CODICE): si legge una volta, si toglie dall'indirizzo e si apre l'anteprima
  // appena l'app è pronta (nessuna schermata iniziale davanti e almeno un conto)
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      const c = u.searchParams.get(MODEL_PARAM);
      if (c) {
        setPendingModelCode(c);
        u.searchParams.delete(MODEL_PARAM);
        window.history.replaceState(null, "", u.pathname + u.search + u.hash);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (pendingModelCode && !loading && account && !showLanguagePicker && !showLegalGate && tourStep === null && !showNewAccount && !modelDlg) {
      setModelDlg({ mode: "import", code: pendingModelCode });
      setPendingModelCode(null);
    }
  }, [pendingModelCode, loading, account, showLanguagePicker, showLegalGate, tourStep, showNewAccount, modelDlg]);
  // Password del conto: si richiude dopo 5 minuti con l'app in background, e quando si passa a un altro conto
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") { hiddenAtRef.current = Date.now(); return; }
      if (hiddenAtRef.current && Date.now() - hiddenAtRef.current > 5 * 60 * 1000) setUnlockedId(null);
      hiddenAtRef.current = null;
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  useEffect(() => { setUnlockedId((u) => (u && u !== activeId ? null : u)); }, [activeId]);
  // giorno cambiato (app lasciata aperta o ripresa): serve per il passaggio al nuovo periodo del budget
  useEffect(() => {
    const check = () => setDayKey((k) => { const n = localToday(); return n === k ? k : n; });
    const id = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, []);
  // Budget: a ogni cambiamento dei dati controlla il nuovo periodo e le soglie 25/50/75/85/100%;
  // gli avvisi compaiono nell'app e ogni soglia scatta una sola volta per categoria in ogni periodo.
  useEffect(() => {
    if (loading || !account || !account.budget) return;
    const res = evaluateBudget(account, localToday());
    if (!res.changed) return;
    if (res.alerts.length) {
      setBudgetAlerts((prev) => [...res.alerts.map((a) => ({ ...a, accountId: account.id, uid: uid() })), ...prev].slice(0, 12));
    }
    persistAccounts({ ...accounts, [account.id]: res.account }, activeId);
  }, [accounts, activeId, loading, dayKey]);
  // bozza del budget: si prepara quando si apre la schermata
  useEffect(() => {
    if (showSettings && settingsSection === "budget" && account) {
      const b = account.budget;
      const per = normalizePeriod(b && b.period, localToday());
      const weeks = per.days % 7 === 0 && per.days >= 7;
      setBudgetDraft({
        type: per.type, startDay: String(per.startDay), anchor: per.anchor,
        customN: String(weeks ? per.days / 7 : per.days), customUnit: weeks ? "weeks" : "days",
        items: Object.fromEntries(Object.entries((b && b.items) || {}).filter(([id]) => account.categories[id]).map(([id, v]) => [id, String(v).replace(".", ",")])),
      });
      setBudgetErr(false);
      setBudgetSaved(false);
    }
  }, [showSettings, settingsSection, activeId]); // eslint-disable-line
  useEffect(() => {
    if (showSettings && account) {
      setCatDraft(JSON.parse(JSON.stringify(account.categories)));
      setCatSaveError(null);
    }
    // non resettare alla schermata menu se è il tour guidato ad aver aperto le Impostazioni
    // su una sezione precisa (altrimenti la sezione target sparisce un istante dopo essere apparsa)
    if (showSettings && tourStep === null) setSettingsSection(null);
  }, [showSettings, account?.id]);
  const applyUpdate = () => {
    if (window.__finbarUpdateSW) window.__finbarUpdateSW(true);
    else window.location.reload();
  };

  // ---- persistence ----
  const persistAccounts = async (accs, active) => {
    setAccounts(accs);
    setActiveId(active);
    try {
      await window.storage.set(ACCOUNTS_KEY, JSON.stringify({ accounts: accs, activeId: active }), false);
    } catch {
      setError(ui.errSave);
    }
    // sincronizzazione su Supabase in background: non blocca mai l'interfaccia
    if (syncCode) {
      setSyncStatus("syncing");
      supabaseSaveWallet(syncCode, { accounts: accs, activeId: active }).then(
        () => setSyncStatus("synced"),
        () => setSyncStatus("error")
      );
    }
  };
  const persistChat = async (next) => {
    setMessages(next);
    try {
      await window.storage.set(CHAT_KEY, JSON.stringify(next), false);
    } catch {}
  };
  const changeTheme = async (key) => {
    setThemeKey(key);
    try { await window.storage.set(THEME_KEY, key, false); } catch {}
  };
  const changeTextScale = async (scale) => {
    setTextScale(scale);
    try { await window.storage.set(TEXT_SCALE_KEY, String(scale), false); } catch {}
  };

  // ---- Riepilogo giornaliero (banner sulla Dashboard -> messaggio in Chat) ----
  // Calcolato per il conto attivo, una sola volta al giorno per conto (recapSeen[accountId] = data ISO
  // dell'ultima volta mostrato). Resta zitto se ieri non c'è stato nessun movimento, come richiesto.
  const changeRecapEnabled = async (val) => {
    setRecapEnabled(val);
    try { await window.storage.set(NOTIF_RECAP_ENABLED_KEY, val ? "1" : "0", false); } catch {}
  };
  const changeRecapMinHour = async (hour) => {
    setRecapMinHour(hour);
    try { await window.storage.set(NOTIF_RECAP_HOUR_KEY, String(hour), false); } catch {}
  };
  const changeTipEnabled = async (val) => {
    setTipEnabled(val);
    try { await window.storage.set(NOTIF_TIP_ENABLED_KEY, val ? "1" : "0", false); } catch {}
  };

  // ---- Consiglio del giorno (Impostazioni -> Notifiche) ----
  // Aspetta che il caricamento iniziale sia finito (loading === false) prima di controllare
  // se mostrarlo: altrimenti, siccome tipSeen parte vuoto prima di sapere il vero valore
  // salvato, rischieremmo di scrivere il messaggio in chat due volte (una con il valore
  // provvisorio, una con quello vero appena arriva) - lo stesso tipo di errore di ordine
  // incontrato con il riepilogo giornaliero, qui prevenuto invece di doverlo correggere dopo.
  useEffect(() => {
    if (loading || !tipEnabled || !account) return;
    const today = todayISO();
    if (tipSeen[account.id] === today) return;
    const accountOffset = Math.max(0, Object.keys(accounts).indexOf(account.id));
    const tipText = getDailyTip(pickLang(TIP_LANGS, appLanguage), new Date(), accountOffset);
    const msg = { role: "assistant", content: tipText, ts: Date.now(), accountId: account.id, kind: "tip" };
    persistChat([...messages, msg]);
    const nextSeen = { ...tipSeen, [account.id]: today };
    setTipSeen(nextSeen);
    window.storage.set(NOTIF_TIP_SEEN_KEY, JSON.stringify(nextSeen), false).catch(() => {});
  }, [loading, tipEnabled, account?.id, tipSeen, appLanguage, accounts]);

  useEffect(() => {
    if (!recapEnabled) { setDailyRecap(null); return; }
    if (new Date().getHours() < recapMinHour) { setDailyRecap(null); return; }
    if (!account) { setDailyRecap(null); return; }
    const today = todayISO();
    if (recapSeen[account.id] === today) { setDailyRecap(null); return; }
    const yesterday = addDaysISO(today, -1);
    const yesterdayTx = account.transactions.filter((tx) => tx.date === yesterday && tx.type !== "init");
    if (yesterdayTx.length === 0) { setDailyRecap(null); return; }
    const net = yesterdayTx.reduce((sum, tx) => sum + (tx.type === "entrata" ? tx.amount : -tx.amount), 0);
    setDailyRecap({ net: Math.round(net * 100) / 100, balance: account.totalBalance, accountId: account.id, currency: account.currency });
  }, [account?.id, account?.transactions, recapSeen, recapEnabled, recapMinHour]);

  const dismissDailyRecap = async (openInChat) => {
    if (!dailyRecap) return;
    const today = todayISO();
    const next = { ...recapSeen, [dailyRecap.accountId]: today };
    setRecapSeen(next);
    try { await window.storage.set(DAILY_RECAP_SEEN_KEY, JSON.stringify(next), false); } catch {}
    if (openInChat) {
      const tr = T[appLanguage] || T.it;
      const msg = { role: "assistant", content: tr.dailyRecapMessage(dailyRecap.net, dailyRecap.balance, dailyRecap.currency), ts: Date.now(), accountId: dailyRecap.accountId };
      await persistChat([...messages, msg]);
      setTab("chat");
    }
    setDailyRecap(null);
  };

  const changeLanguage = async (lang) => {
    setAppLanguage(lang);
    setShowLanguagePicker(false);
    try { await window.storage.set(LANGUAGE_KEY, lang, false); } catch {}
  };
  const acceptLegal = async () => {
    setShowLegalGate(false);
    setLegalGateChecked(false);
    try { await window.storage.set(LEGAL_ACCEPTED_KEY, LEGAL_VERSION, false); } catch {}
  };
  // ---- tour guidato: parte ad ogni creazione di conto (nuovo o aggiuntivo) ----
  const getTourRef = (target) => ({
    balance: tourBalanceRef,
    pie: tourPieRef,
    sync: codeInputRef,
    pct: tourCategoriesRef,
    share: tourShareRef,
    budget: tourBudgetRef,
    dues: tourDuesRef,
    notif: tourNotifRef,
    lock: tourLockRef,
    chat: tourChatInputRef,
    history: tourHistoryRef,
  }[target]);
  const activateTourStep = (index) => {
    const steps = TOUR_STEPS[appLanguage] || TOUR_STEPS.it;
    const step = steps[index];
    if (!step) return;
    if (step.target === "balance" || step.target === "pie") {
      setShowSettings(false);
      setTab("dash");
    } else if (step.target === "sync") {
      setShowSettings(true);
      setSettingsSection("sync");
    } else if (step.target === "pct" || step.target === "share") {
      setShowSettings(true);
      setSettingsSection("categories");
    } else if (step.target === "budget") {
      setShowSettings(true);
      setSettingsSection("budget");
    } else if (step.target === "dues") {
      setShowSettings(true);
      setSettingsSection("dues");
    } else if (step.target === "notif") {
      setShowSettings(true);
      setSettingsSection("notifications");
    } else if (step.target === "lock") {
      setShowSettings(true);
      setSettingsSection("lock");
    } else if (step.target === "chat") {
      setShowSettings(false);
      setTab("chat");
    } else if (step.target === "history") {
      setShowSettings(false);
      setTab("history");
    }
  };
  const startTour = () => {
    tourDirRef.current = 1;
    setTourStep(0);
    activateTourStep(0);
  };
  // torna al passo precedente (la freccetta nella nuvoletta; al primo passo non c'è)
  const tourPrev = () => {
    if (tourStep === null) return;
    if (tourStep <= 0) { tourDirRef.current = 1; tourNext(); return; }
    tourDirRef.current = -1;
    activateTourStep(tourStep - 1);
    setTourStep(tourStep - 1);
  };
  const tourNext = () => {
    tourDirRef.current = 1;
    const steps = TOUR_STEPS[appLanguage] || TOUR_STEPS.it;
    setTourStep((s) => {
      const next = (s ?? -1) + 1;
      if (next >= steps.length) {
        setTourRect(null);
        return null;
      }
      activateTourStep(next);
      return next;
    });
  };
  const tourSkip = () => {
    setTourStep(null);
    setTourRect(null);
    setShowSettings(false);
  };
  useEffect(() => {
    if (tourStep === null) return;
    const steps = TOUR_STEPS[appLanguage] || TOUR_STEPS.it;
    const step = steps[tourStep];
    if (!step) return;
    const measure = () => {
      const ref = getTourRef(step.target);
      if (ref && ref.current) {
        if (["share", "budget", "dues", "notif", "lock"].includes(step.target) && ref.current.scrollIntoView) {
          ref.current.scrollIntoView({ block: "center" });
          setTimeout(() => { if (ref.current) setTourRect(ref.current.getBoundingClientRect()); }, 90);
        } else {
          setTourRect(ref.current.getBoundingClientRect());
        }
      } else {
        // l'elemento non esiste in questo momento (es. nessuna categoria con saldo > 0 da mostrare): salta lo step,
        // nella direzione in cui si stava andando
        if (tourDirRef.current === -1) tourPrev(); else tourNext();
      }
    };
    const t1 = setTimeout(measure, 80);
    window.addEventListener("resize", measure);
    return () => { clearTimeout(t1); window.removeEventListener("resize", measure); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourStep, appLanguage, tab, showSettings, settingsSection]);
  // Cambia valuta CONVERTENDO davvero i saldi al tasso di cambio reale del giorno.
  // Prova prima Frankfurter (tassi BCE), e se non risponde prova un secondo servizio
  // di riserva (open.er-api.com) — entrambi gratuiti, senza chiave API.
  // Lo storico delle transazioni NON viene toccato: ogni transazione resta nella
  // valuta in cui è stata fatta (già memorizzata su ciascuna al momento della registrazione).
  const fetchExchangeRate = async (from, to) => {
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${from}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.rates && data.rates[to]) return data.rates[to];
      }
    } catch (e) {
      console.warn("Servizio principale non raggiungibile, provo la riserva:", e);
    }
    try {
      const res2 = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`);
      if (res2.ok) {
        const data2 = await res2.json();
        if (data2 && data2.rates && data2.rates[to]) return data2.rates[to];
      }
    } catch (e) {
      console.warn("Anche il servizio di riserva non ha risposto:", e);
    }
    return null;
  };
  const changeCurrency = async (code) => {
    if (!account || code === account.currency) return;
    setCurrencyError(null);
    setCurrencyConverting(true);
    try {
      const from = account.currency || "EUR";
      const rate = await fetchExchangeRate(from, code);
      if (!rate) throw new Error("no rate available from either provider");
      const acc = JSON.parse(JSON.stringify(account));
      acc.currency = code;
      acc.totalBalance = acc.totalBalance * rate;
      Object.keys(acc.categories).forEach((cid) => {
        acc.categories[cid].balance = acc.categories[cid].balance * rate;
      });
      persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
    } catch (e) {
      console.error("Conversione valuta fallita:", e);
      setCurrencyError(ui.currencyConvertError);
    } finally {
      setCurrencyConverting(false);
    }
  };
  const codeInputRef = useRef(null);
  const copySyncCode = async () => {
    if (!syncCode) return;
    // 1) prova l'API moderna
    try {
      await navigator.clipboard.writeText(syncCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return;
    } catch {}
    // 2) fallback: seleziona il testo nel campo e prova execCommand (funziona anche in iframe più restrittivi)
    try {
      const el = codeInputRef.current;
      if (el) {
        el.focus();
        el.select();
        el.setSelectionRange(0, syncCode.length);
        const ok = document.execCommand("copy");
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
          return;
        }
      }
    } catch {}
    // 3) niente ha funzionato: il testo resta comunque selezionato, l'utente può copiarlo a mano
    setError("Non sono riuscito a copiare in automatico: il codice è selezionato, usa \"copia\" dal menu del telefono.");
  };
  const restoreFromCode = async () => {
    const code = restoreInput.trim().toUpperCase();
    if (!code) return;
    setRestoring(true);
    setRestoreError(null);
    try {
      const data = await supabaseGetWallet(code);
      if (!data) {
        setRestoreError("Nessun dato trovato per questo codice.");
        return;
      }
      const accs = data.accounts || {};
      const active = data.activeId || Object.keys(accs)[0] || null;
      setAccounts(accs);
      setActiveId(active);
      try { await window.storage.set(ACCOUNTS_KEY, JSON.stringify({ accounts: accs, activeId: active }), false); } catch {}
      // da questo momento questo dispositivo "adotta" il codice recuperato
      setSyncCode(code);
      try { await window.storage.set(SYNC_CODE_KEY, code, false); } catch {}
      setSyncStatus("synced");
      setRestoreInput("");
      setShowNewAccount(false);
      setShowSettings(false);
    } catch {
      setRestoreError("Errore di connessione, riprova.");
    } finally {
      setRestoring(false);
    }
  };

  // ---- account actions ----
  const createAccount = (name, balance, currencyCode) => {
    const acc = newAccount(name || "Conto", isNaN(balance) ? 0 : balance, currencyCode, appLanguage);
    const next = { ...accounts, [acc.id]: acc };
    persistAccounts(next, acc.id);
    setShowNewAccount(false);
    startTour();
  };
  const deleteAccount = (id) => {
    const next = { ...accounts };
    delete next[id];
    const remaining = Object.keys(next);
    persistAccounts(next, remaining[0] || null);
    if (remaining.length === 0) setShowNewAccount(true);
  };
  const updateCategoryPctDraft = (catId, pct) => {
    setCatDraft((d) => ({ ...d, [catId]: { ...d[catId], pct } }));
  };
  const CAT_COLORS = ["#F0B429", "#E85D4A", "#4E7FFF", "#B57EDC", "#00C2A8", "#2ECC71", "#8891A5", "#FF7A6B", "#4EC9FF", "#D4A94E"];
  const addCategoryDraft = (label) => {
    const clean = label.trim();
    if (!clean || !catDraft) return;
    const id = clean.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + uid().slice(0, 4);
    const usedColors = Object.values(catDraft).map((c) => c.color);
    const color = CAT_COLORS.find((c) => !usedColors.includes(c)) || CAT_COLORS[Object.keys(catDraft).length % CAT_COLORS.length];
    setCatDraft((d) => ({ ...d, [id]: { label: clean, pct: 0, color, balance: 0 } }));
    setCatSaveError(null);
  };
  const deleteCategoryDraft = (id) => {
    if (!catDraft || Object.keys(catDraft).length <= 1) return;
    const next = { ...catDraft };
    delete next[id];
    setCatDraft(next);
    setCatSaveError(null);
  };
  const renameCategoryDraft = (id, label) => {
    setCatDraft((d) => ({ ...d, [id]: { ...d[id], label } }));
  };
  // Salva le categorie SOLO se le percentuali sommano esattamente a 100%.
  // Al salvataggio, ricalcola anche il saldo di ogni categoria in base alle nuove
  // percentuali applicate al saldo totale del conto (correggendo eventuali scostamenti).
  const saveCategoriesDraft = () => {
    if (!catDraft) return;
    const totalPct = Math.round(Object.values(catDraft).reduce((s, c) => s + (Number(c.pct) || 0), 0));
    if (totalPct !== 100) {
      setCatSaveError(`${ui.catErrorPrefix} ${totalPct}${ui.catErrorSuffix}`);
      return;
    }
    const newCats = {};
    Object.entries(catDraft).forEach(([id, c]) => {
      newCats[id] = { ...c, label: c.label.trim() || c.label, balance: (account.totalBalance * (Number(c.pct) || 0)) / 100 };
    });
    const acc = { ...account, categories: newCats };
    persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
    setCatSaveError(null);
  };
  // Applica un modello di categorie (copiato da un altro conto o importato) al conto scelto e lo salva subito:
  // la conferma con gli avvisi è nel dialogo, quindi qui non c'è una bozza intermedia.
  const applyModel = (destId, items) => {
    const dest = accounts[destId];
    if (!dest) return;
    const acc = applyPlan(dest, planApply(dest, items));
    persistAccounts({ ...accounts, [destId]: acc }, activeId);
    if (destId === activeId) {
      setCatDraft(JSON.parse(JSON.stringify(acc.categories)));
      setCatSaveError(null);
    }
  };
  // ---- password del conto ----
  const isLockedAcc = (a) => !!(a && a.lock && unlockedId !== a.id);
  const setAccountLock = (lock) => {
    persistAccounts({ ...accounts, [account.id]: { ...account, lock } }, activeId);
    setUnlockedId(account.id);
  };
  const removeAccountLock = (id) => {
    const a = { ...accounts[id] };
    delete a.lock;
    persistAccounts({ ...accounts, [id]: a }, activeId);
    setUnlockedId(id);
  };
  const forgetLearnedTerm = (word) => {
    const next = { ...(account.learnedTerms || {}) };
    delete next[word];
    persistAccounts({ ...accounts, [account.id]: { ...account, learnedTerms: next } }, activeId);
  };
  const forgetCustomTypeWord = (word) => {
    const next = { ...(account.customTypeWords || {}) };
    delete next[word];
    persistAccounts({ ...accounts, [account.id]: { ...account, customTypeWords: next } }, activeId);
  };

  // ---- recurring income actions ----
  const addRecurring = (rule) => {
    const withRule = { ...account, recurring: [...(account.recurring || []), { ...rule, id: uid(), lastAppliedDate: null }] };
    const { acc: processed } = processRecurringForAccount(withRule, todayISO());
    persistAccounts({ ...accounts, [processed.id]: processed }, activeId);
  };
  const deleteRecurring = (id) => {
    const acc = { ...account, recurring: (account.recurring || []).filter((r) => r.id !== id) };
    persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
  };
  const transferBetween = (fromId, toId, amount) => {
    if (!fromId || !toId || fromId === toId || !amount || amount <= 0) return;
    if (isLockedAcc(accounts[fromId])) return; // da un conto con password bloccato non si preleva
    const transferId = uid(); // collega le due transazioni: servono per annullarle insieme
    // Passa dalla stessa logica delle altre operazioni (breakdown + categorie), così saldo totale
    // e categorie restano allineati; se il conto non ha categorie, ripiega sul solo saldo totale.
    const build = (acc0, type, label) => {
      const r = applyTransaction(acc0, { transactionType: type, amount, category: "TUTTE", note: "" });
      if (r.ok) {
        r.acc.transactions[0].category = label;
        r.acc.transactions[0].transferId = transferId;
        return r.acc;
      }
      const c = JSON.parse(JSON.stringify(acc0));
      c.totalBalance += type === "spesa" ? -amount : amount;
      c.transactions.unshift({ id: uid(), type, amount, category: label, note: "", date: todayISO(), transferId });
      return c;
    };
    const fromName = accounts[fromId].name;
    const toName = accounts[toId].name;
    const from = build(accounts[fromId], "spesa", `Trasferito a ${toName}`);
    const to = build(accounts[toId], "entrata", `Ricevuto da ${fromName}`);
    persistAccounts({ ...accounts, [from.id]: from, [to.id]: to }, activeId);
    setShowTransfer(false);
  };

  // ---- Scadenze e debiti: azioni ----
  const saveDue = (fields, id) => {
    const d = makeDue({ ...fields, id: id || undefined });
    if (!d) return false;
    const acc = { ...account, dues: [...(account.dues || []).filter((x) => x.id !== d.id), d] };
    persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
    setEditingDueId(null);
    return true;
  };
  const deleteDue = (id) => {
    const acc = { ...account, dues: (account.dues || []).filter((x) => x.id !== id) };
    persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
    if (editingDueId === id) setEditingDueId(null);
  };
  // "Pagato": registra la spesa (o l'incasso) e fa avanzare o chiude la scadenza. Senza categoria chiede quale usare.
  const payDueNow = async (dueId, categoryOverride) => {
    const res = payDue(account, dueId, categoryOverride);
    if (res.needCategory) { setPayDueTarget(dueId); return; }
    setPayDueTarget(null);
    if (!res.ok) { setError(trUI.duesPayFailed); return; }
    persistAccounts({ ...accounts, [res.acc.id]: res.acc }, activeId);
    const nextWhen = res.nextDate ? formatDueDate(res.nextDate, appLanguage) : null;
    await persistChat([...messages, { role: "assistant", content: trUI.duePaidMsg(res.due.label, res.due.amount, account.currency, res.acc.totalBalance, nextWhen, res.cleared, res.due.type === "entrata"), ts: Date.now(), accountId: activeId, txOk: true }]);
  };

  // ---- Notifiche push: attivazione / disattivazione ----
  const enablePush = async () => {
    setPushError(null);
    setPushBusy(true);
    let createdSub = null;
    try {
      if (!syncCode) throw new Error("need-sync");
      const perm = await Notification.requestPermission(); // dentro il tocco dell'utente, altrimenti il browser lo ignora
      setPushPermission(perm);
      if (perm !== "granted") return;
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
        createdSub = sub;
      }
      await savePushSubscription(sub, { syncCode, language: pickLang(PUSH_LANGS, appLanguage), hour: recapMinHour, recap: recapEnabled, hide: pushHide, accountId: activeId, dues: pushDues, budget: pushBudget });
      setPushOn(true);
      setShowPushIntro(false);
    } catch (e) {
      // se il server non ha registrato l'iscrizione, non lascio il dispositivo iscritto a metà
      try { if (createdSub) await createdSub.unsubscribe(); } catch {}
      setPushError(braveBrowser ? "brave" : "generic");
    } finally {
      setPushBusy(false);
    }
  };
  const disablePush = async () => {
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        // se il server non è raggiungibile, l'iscrizione verrà comunque rimossa al primo invio (il servizio push risponde "scaduta")
        try { await supabaseRpc("finex_push_unsubscribe", { p_endpoint: sub.endpoint }); } catch {}
        await sub.unsubscribe();
      }
      setPushOn(false);
    } catch {}
    setPushBusy(false);
  };
  const handlePushToggle = () => {
    if (pushBusy) return;
    if (pushOn) disablePush();
    else { setPushError(null); setShowPushIntro(!showPushIntro); }
  };
  const changePushHide = async (val) => {
    setPushHide(val);
    try { await window.storage.set(PUSH_HIDE_AMOUNTS_KEY, val ? "1" : "0", false); } catch {}
  };
  const changePushDues = async (val) => {
    setPushDues(val);
    try { await window.storage.set(PUSH_DUES_KEY, val ? "1" : "0", false); } catch {}
  };
  const changePushBudget = async (val) => {
    setPushBudget(val);
    try { await window.storage.set(PUSH_BUDGET_KEY, val ? "1" : "0", false); } catch {}
  };
  // perché l'interruttore non si può usare (null = tutto a posto)
  const pushBlocked = pushSupport !== "ok" ? pushSupport : !syncCode ? "need-sync" : pushPermission === "denied" ? "denied" : null;
  const renderToggle = (on, onClick, label, disabled = false) => (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 13, border: "none", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.45 : 1, background: on ? t.accent : t.surfaceBorder, position: "relative", transition: "background 0.15s" }}
    >
      <div style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
    </button>
  );

  // Annulla l'ultima operazione del conto attivo (trasferimenti: entrambi i lati)
  const undoLast = () => {
    const res = undoLastOperation(accounts, activeId);
    if (res.ok) persistAccounts(res.accounts, activeId);
    return res;
  };

  // ---- transaction helpers ----
  const commitTransaction = (payload) => {
    const { acc, ok } = applyTransaction(account, payload);
    if (ok) persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
    return ok;
  };

  // ---- Esportazione cronologia in CSV ----
  // Delimitatore ";" (non ",") e virgola come separatore decimale per l'italiano:
  // così il file si apre già formattato correttamente in Excel IT senza bisogno
  // di "Testo in colonne". Ordine cronologico crescente (dal più vecchio), come
  // un normale estratto conto, diverso dall'elenco in app che è più recente-prima.
  const exportHistoryCSV = () => {
    if (!account || account.transactions.length === 0) return;
    const tr = T[appLanguage] || T.it;
    const useComma = COMMA_DECIMAL_LANGS.includes(appLanguage);
    const headers = [ui.csvDate, ui.csvType, ui.csvCategory, ui.csvAmount, ui.csvCurrency, ui.csvNote];
    const escape = (v) => {
      const s = String(v ?? "");
      return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const rows = [...account.transactions].reverse().map((tx) => {
      const typeLabel = tx.type === "entrata" ? tr.income : tx.type === "spesa" ? tr.expense : ui.initialBalance;
      const signedAmount = tx.type === "spesa" ? -tx.amount : tx.amount;
      const amountStr = useComma ? signedAmount.toFixed(2).replace(".", ",") : signedAmount.toFixed(2);
      return [tx.date, typeLabel, tx.category, amountStr, tx.currency || account.currency, tx.note || ""];
    });
    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(escape).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (account.name || "conto").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    a.href = url;
    a.download = `finbar-storico-${safeName}-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ---- Esportazione cronologia in PDF ----
  // Stessa fonte dati e stesso ordine cronologico del CSV, ma già impaginata:
  // si apre su qualunque telefono senza bisogno di un'app di fogli di calcolo.
  const exportHistoryPDF = () => {
    if (!account || account.transactions.length === 0) return;
    const tr = T[appLanguage] || T.it;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Finbar — ${account.name}`, 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(120);
    doc.text(`${ui.exportedOn}: ${todayISO()}`, 14, 25);
    doc.text(`${ui.totalBalance}: ${currency(account.totalBalance, account.currency)}`, 14, 30);
    const rows = [...account.transactions].reverse().map((tx) => {
      const typeLabel = tx.type === "entrata" ? tr.income : tx.type === "spesa" ? tr.expense : ui.initialBalance;
      const signedAmount = tx.type === "spesa" ? -tx.amount : tx.amount;
      return [tx.date, typeLabel, tx.category, currency(signedAmount, tx.currency || account.currency), tx.note || ""];
    });
    autoTable(doc, {
      startY: 36,
      head: [[ui.csvDate, ui.csvType, ui.csvCategory, ui.csvAmount, ui.csvNote]],
      body: rows,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [50, 50, 60] },
      columnStyles: { 3: { halign: "right" } },
    });
    const safeName = (account.name || "conto").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    doc.save(`finbar-storico-${safeName}-${todayISO()}.pdf`);
  };

  const resolveCategoryChoice = (categoryId) => {
    if (!pendingCategoryChoice) return;
    const { amount, transactionType, note, rawText } = pendingCategoryChoice;

    // ---- self-learning: se ho scelto una categoria specifica (non "tutte"),
    // imparo le parole del messaggio che l'avevano suggerita, per la prossima volta ----
    let accForLearning = account;
    if (categoryId !== "TUTTE" && rawText) {
      const learnable = extractLearnableWords(rawText);
      if (learnable.length > 0) {
        const nextLearned = { ...(account.learnedTerms || {}) };
        learnable.forEach((w) => { nextLearned[w] = categoryId; });
        accForLearning = { ...account, learnedTerms: nextLearned };
      }
    }

    const { acc, ok } = applyTransaction(accForLearning, { transactionType, amount, category: categoryId, note });
    if (ok) persistAccounts({ ...accounts, [acc.id]: acc }, activeId);

    const tr = T[appLanguage] || T.it;
    const label = transactionType === "spesa" ? tr.expense : tr.income;
    const catLabel = categoryId === "TUTTE" ? tr.dividedAll : account.categories[categoryId]?.label || categoryId;
    persistChat([...messages, {
      role: "assistant",
      content: ok ? tr.savedTx(label, amount, catLabel, account.currency) : tr.txFailed,
      ts: Date.now(), accountId: activeId, txOk: ok,
    }]);
    setPendingCategoryChoice(null);
  };

  // ---- voice ----
  const toggleMic = () => {
    if (!voiceSupported || !recognitionRef.current) return;
    if (listening) { recognitionRef.current.stop(); setListening(false); }
    else { try { setInput(""); recognitionRef.current.start(); } catch { setListening(false); } }
  };
  const speak = (text) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[{}"[\]]/g, ""));
    u.lang = TTS_LANG[appLanguage] || "it-IT";
    window.speechSynthesis.speak(u);
  };

  // ---- chat send ----
  const send = async () => {
    const rawInput = input.trim();
    if (!rawInput || sending || !account) return;
    // il testo da riconoscere ha le sottounità (centesimi, bani…) già trasformate in numero; in chat resta quello scritto
    const text = normalizeSubunits(rawInput, account.currency);
    setInput("");
    setError(null);
    if (listening) toggleMic();
    const userMsg = { role: "user", content: rawInput, ts: Date.now(), accountId: activeId };
    const next = [...messages, userMsg];
    await persistChat(next);
    const tr = T[appLanguage] || T.it;

    // ---- 0) comando "parola = significato" per insegnare nuove parole (es. "vinto=guadagno") ----
    const teach = parseTeachCommand(text);
    if (teach) {
      const { word, meaningNorm, meaningRaw } = teach;
      let updatedAcc = null;
      let confirmMsg = null;

      if (matchAny(meaningNorm, INCOME_WORDS) || INCOME_HINTS.some((h) => meaningNorm.includes(normalizeText(h)))) {
        updatedAcc = { ...account, customTypeWords: { ...(account.customTypeWords || {}), [word]: "entrata" } };
        confirmMsg = tr.wordTaughtType(word, tr.income);
      } else if (matchAny(meaningNorm, EXPENSE_WORDS) || EXPENSE_HINTS.some((h) => meaningNorm.includes(normalizeText(h)))) {
        updatedAcc = { ...account, customTypeWords: { ...(account.customTypeWords || {}), [word]: "spesa" } };
        confirmMsg = tr.wordTaughtType(word, tr.expense);
      } else {
        const matchedCat = Object.entries(account.categories).find(([, c]) => {
          const catNorm = normalizeText(c.label);
          return meaningNorm.includes(catNorm) || catNorm.includes(meaningNorm);
        });
        if (matchedCat) {
          const [catId, cat] = matchedCat;
          updatedAcc = { ...account, learnedTerms: { ...(account.learnedTerms || {}), [word]: catId } };
          confirmMsg = tr.wordTaughtCategory(word, cat.label);
        }
      }

      if (updatedAcc) {
        persistAccounts({ ...accounts, [updatedAcc.id]: updatedAcc }, activeId);
        await persistChat([...next, { role: "assistant", content: confirmMsg, ts: Date.now(), accountId: activeId }]);
      } else {
        await persistChat([...next, { role: "assistant", content: tr.wordTeachUnknown(meaningRaw), ts: Date.now(), accountId: activeId }]);
      }
      return;
    }

    // ---- 1) comando "Modifica saldo a [cifra]": imposta il saldo totale e ricalcola le categorie ----
    const setBalanceValue = matchSetBalanceCommand(text);
    if (setBalanceValue !== null) {
      const acc = JSON.parse(JSON.stringify(account));
      acc.totalBalance = setBalanceValue;
      Object.keys(acc.categories).forEach((cid) => {
        acc.categories[cid].balance = (setBalanceValue * (acc.categories[cid].pct || 0)) / 100;
      });
      persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
      await persistChat([...next, { role: "assistant", content: tr.balanceSet(setBalanceValue, account.currency), ts: Date.now(), accountId: activeId }]);
      return;
    }

    // ---- 1b) correzione dell'ultima operazione (es. "erano 25 non 20"): cambia solo l'importo, tipo e categoria restano gli stessi ----
    const correctValue = matchCorrectLastCommand(text);
    if (correctValue !== null) {
      const last = account.transactions[0];
      if (last && last.type !== "init") {
        const { acc, ok, old } = correctLastTransactionAmount(account, correctValue);
        if (ok) {
          persistAccounts({ ...accounts, [acc.id]: acc }, activeId);
          const label = old.type === "spesa" ? tr.expense : tr.income;
          await persistChat([...next, { role: "assistant", content: tr.txCorrected(label, old.amount, correctValue, account.currency, acc.totalBalance), ts: Date.now(), accountId: activeId }]);
          return;
        }
      }
      await persistChat([...next, { role: "assistant", content: tr.txCorrectFailed, ts: Date.now(), accountId: activeId }]);
      return;
    }

    // ---- 1c) "annulla" / "undo": toglie l'ultima operazione registrata ----
    if (matchUndoLastCommand(text)) {
      const res = undoLast();
      let content;
      if (res.ok) {
        content = tr.txUndone(res.removed.type === "spesa" ? tr.expense : tr.income, res.removed.amount, account.currency, res.account.totalBalance);
      } else {
        content = res.reason === "pairBlocked" ? tr.txUndoBlocked : res.reason === "noDetails" ? tr.txUndoNoDetails : tr.txUndoFailed;
      }
      await persistChat([...next, { role: "assistant", content, ts: Date.now(), accountId: activeId, txOk: res.ok }]);
      return;
    }

    // ---- 1d) scadenze: "quali scadenze ho?" e "ricordami che il 23 novembre devo pagare 200" ----
    if (matchDueListCommand(text)) {
      const todayL = localTodayISO();
      const items = upcomingDues(account, todayL, 60).slice(0, 8);
      const lines = items.map((d) => `• ${formatDueDate(d.date, appLanguage)} — ${d.label} · ${currency(d.amount, account.currency)} (${dueWhenText(daysBetweenISO(todayL, d.date), tr)})`);
      const content = items.length === 0 ? tr.dueListEmpty : [tr.dueListHeader, ...lines].join("\n");
      await persistChat([...next, { role: "assistant", content, ts: Date.now(), accountId: activeId }]);
      return;
    }
    const dueCmd = parseDueCommand(text, localTodayISO(), appLanguage, account);
    if (dueCmd) {
      const nd = dueCmd.ok ? makeDue(dueCmd.due) : null;
      if (!nd) {
        await persistChat([...next, { role: "assistant", content: tr.dueHelp, ts: Date.now(), accountId: activeId }]);
        return;
      }
      const accWithDue = { ...account, dues: [...(account.dues || []), nd] };
      persistAccounts({ ...accounts, [accWithDue.id]: accWithDue }, activeId);
      const repLabel = nd.repeat === "weekly" ? tr.duesWeekly : nd.repeat === "monthly" ? tr.duesMonthly : nd.repeat === "yearly" ? tr.duesYearly : "";
      const whenText = formatDueDate(nd.date, appLanguage, { weekday: true, year: dueCmd.rolled });
      await persistChat([...next, { role: "assistant", content: tr.dueAdded(nd.label, whenText, nd.amount, account.currency, nd.type === "entrata", repLabel), ts: Date.now(), accountId: activeId, txOk: true }]);
      return;
    }

    // ---- 2) prova a dividere il messaggio in più comandi (es. "aggiungi €7 in trasporti e togli €2 da svago") ----
    const compoundSegments = splitCompoundSegments(text);
    if (compoundSegments) {
      const parsedSegments = compoundSegments.map((seg) => parseTransactionOnly(seg, account));
      if (parsedSegments.every((p) => p.kind === "transaction")) {
        let workingAccount = account;
        const results = [];
        for (const seg of parsedSegments) {
          const { acc, ok } = applyTransaction(workingAccount, { transactionType: seg.transactionType, amount: seg.amount, category: seg.category, note: seg.note });
          if (ok) workingAccount = acc;
          results.push({ ...seg, ok });
        }
        if (workingAccount !== account) {
          persistAccounts({ ...accounts, [workingAccount.id]: workingAccount }, activeId);
        }
        const lines = results.map((r) => {
          const label = r.transactionType === "spesa" ? tr.expense : tr.income;
          return r.ok ? tr.txRegistered(label, r.amount, r.note, account.currency) : tr.txFailed;
        });
        await persistChat([...next, {
          role: "assistant", content: lines.join("\n"), ts: Date.now(), accountId: activeId, txOk: results.every((r) => r.ok),
        }]);
        return;
      }
      // se anche solo un pezzo non è una transazione completa (es. categoria mancante),
      // rinuncio alla divisione e proseguo trattando il messaggio per intero, come prima
    }

    // ---- 3) prova il parser locale: gratis, istantaneo, niente chiamata AI ----
    const local = localParseMessage(text, account, appLanguage);

    if (local.kind === "answer") {
      await persistChat([...next, { role: "assistant", content: local.text, ts: Date.now(), accountId: activeId }]);
      return;
    }
    if (local.kind === "transaction") {
      const ok = commitTransaction({ transactionType: local.transactionType, amount: local.amount, category: local.category, note: local.note });
      const label = local.transactionType === "spesa" ? tr.expense : tr.income;
      await persistChat([...next, {
        role: "assistant",
        content: ok ? tr.txRegistered(label, local.amount, local.note, account.currency) : tr.txFailed,
        ts: Date.now(), accountId: activeId, txOk: ok,
      }]);
      return;
    }
    if (local.kind === "need_category") {
      setPendingCategoryChoice({ amount: local.amount, transactionType: local.transactionType, note: local.note, rawText: text });
      const label = local.transactionType === "spesa" ? tr.expense : tr.income;
      await persistChat([...next, {
        role: "assistant",
        content: tr.needCategory(label, local.amount, account.currency),
        ts: Date.now(), accountId: activeId,
      }]);
      return;
    }

    // ---- 4) fallback: solo se il parser locale non ha capito ----
    if (!AI_FALLBACK_ENABLED) {
      await persistChat([...next, { role: "assistant", content: tr.txNotUnderstood, ts: Date.now(), accountId: activeId }]);
      return;
    }
    // (codice AI sotto: inattivo finché AI_FALLBACK_ENABLED è false — vedi nota in cima al file)
    setSending(true);
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 400,
          system: buildChatSystemPrompt(account, appLanguage),
          messages: [{ role: "user", content: text }],
        }),
      });
      const data = await response.json();
      const raw = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      let displayText = raw;
      let txOk = null;
      try {
        const parsed = JSON.parse(raw);
        if (parsed.type === "transaction") {
          txOk = commitTransaction({ transactionType: parsed.transactionType, amount: parsed.amount, category: parsed.category, note: parsed.note });
          const label = parsed.transactionType === "spesa" ? tr.expense : tr.income;
          displayText = txOk ? tr.txRegistered(label, parsed.amount, parsed.note, account.currency) : tr.txFailed;
        } else if (parsed.type === "correct_last") {
          const last = account.transactions[0];
          const { acc: correctedAcc, ok: correctOk, old } = correctLastTransactionAmount(account, parsed.amount);
          txOk = correctOk;
          if (correctOk) {
            persistAccounts({ ...accounts, [correctedAcc.id]: correctedAcc }, activeId);
            const label = old.type === "spesa" ? tr.expense : tr.income;
            displayText = tr.txCorrected(label, old.amount, parsed.amount, account.currency, correctedAcc.totalBalance);
          } else {
            displayText = tr.txCorrectFailed;
          }
        } else if (parsed.type === "question" || parsed.type === "response") {
          displayText = parsed.question || parsed.text;
        }
      } catch {
        // not JSON, show raw text as-is
      }
      const assistantMsg = { role: "assistant", content: displayText, ts: Date.now(), accountId: activeId, txOk };
      await persistChat([...next, assistantMsg]);
    } catch {
      setError(ui.errAI);
    } finally {
      setSending(false);
    }
  };

  // ---- receipt scan ----
  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !account) return;
    setSending(true);
    setError(null);
    try {
      const parsed = await scanReceiptWithTesseract(file, account, pickLang(OCR_LANGS, appLanguage));
      if (parsed.error) {
        await persistChat([...messages, { role: "assistant", content: `Non sono riuscito a leggere lo scontrino: ${parsed.error}`, ts: Date.now(), accountId: activeId }]);
      } else {
        setPendingReceipt(parsed);
      }
    } catch {
      setError("Non sono riuscito ad analizzare l'immagine.");
    } finally {
      setSending(false);
    }
  };
  const confirmReceipt = () => {
    if (!pendingReceipt) return;
    commitTransaction({ transactionType: pendingReceipt.transactionType, amount: pendingReceipt.amount, category: pendingReceipt.category, note: pendingReceipt.note });
    persistChat([...messages, { role: "assistant", content: `Scontrino registrato: ${currency(pendingReceipt.amount, account.currency)} · ${pendingReceipt.note || ""}`, ts: Date.now(), accountId: activeId, txOk: true }]);
    setPendingReceipt(null);
  };

  const chatForAccount = useMemo(() => messages.filter((m) => m.accountId === activeId), [messages, activeId]);
  const archivedCount = chatForAccount.filter((m) => m.archived).length;
  const visibleChat = showArchived ? chatForAccount : chatForAccount.filter((m) => !m.archived);

  const todayLocal = localTodayISO(); // giorno di calendario locale, per le scadenze
  const dueList = account ? upcomingDues(account, todayLocal, 14) : [];

  // Archivia (nasconde, ma non cancella) tutti i messaggi del conto attivo fino a quello scelto incluso.
  const archiveUpTo = (msgIdx) => {
    persistChat(messages.map((m, i) => (i <= msgIdx && m.accountId === activeId && !m.archived ? { ...m, archived: true } : m)));
    setSelectedMsgIdx(null);
  };
  const restoreArchived = () => {
    persistChat(messages.map((m) => {
      if (m.accountId !== activeId || !m.archived) return m;
      const { archived, ...rest } = m;
      return rest;
    }));
    setShowArchived(false);
    setConfirmDelArchived(false);
  };
  // Elimina DAVVERO i messaggi archiviati del conto attivo (non si possono più recuperare).
  const deleteArchived = () => {
    persistChat(messages.filter((m) => !(m.accountId === activeId && m.archived)));
    setShowArchived(false);
    setConfirmDelArchived(false);
  };

  // Freccette di scorrimento: visibili solo mentre si scorre (spariscono dopo ~1,6 s di inattività).
  const keepArrowsVisible = () => {
    clearTimeout(arrowHideTimer.current);
    arrowHideTimer.current = setTimeout(() => setChatArrows((a) => ({ ...a, show: false })), 1600);
  };
  // Elemento che scorre davvero la chat. In ordine: l'ultimo elemento visto scorrere, il contenitore dei messaggi,
  // un suo antenato che scorre, altrimenti la pagina intera (dipende dall'altezza del layout sul dispositivo).
  const pageScroller = () => document.scrollingElement || document.documentElement;
  const findChatScroller = () => {
    const remembered = chatScrollElRef.current;
    if (remembered && remembered.isConnected && remembered.scrollHeight > remembered.clientHeight + 2) return remembered;
    let el = scrollRef.current;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.scrollHeight > el.clientHeight + 2) {
        const oy = window.getComputedStyle(el).overflowY;
        if (oy === "auto" || oy === "scroll" || oy === "overlay") return el;
      }
      el = el.parentElement;
    }
    return pageScroller();
  };
  chatFindScrollerRef.current = findChatScroller;
  // Mostra le freccette. "source" dice chi ha chiamato: scorrimento, tocco, rotella o controllo periodico.
  const handleChatScroll = (source = "scroll") => {
    const d = arrowDiag.current;
    d[source] = (d[source] || 0) + 1;
    if (Date.now() < ignoreScrollUntil.current) { d.ignored += 1; return; }
    if (tab !== "chat") return;
    const el = findChatScroller();
    d.lastScroller = el === pageScroller() ? "pagina" : el === scrollRef.current ? "messaggi" : "altro";
    d.lastPos = Math.round(el.scrollTop);
    d.lastMax = Math.round(el.scrollHeight - el.clientHeight);
    const next = { show: true, atTop: el.scrollTop < 8, atBottom: el.scrollHeight - el.scrollTop - el.clientHeight < 8 };
    setChatArrows((a) => (a.show === next.show && a.atTop === next.atTop && a.atBottom === next.atBottom ? a : next));
    keepArrowsVisible();
    d.shown += 1;
  };
  chatScrollHandlerRef.current = handleChatScroll;
  // un tocco: scorre di circa una schermata; due tocchi ravvicinati: inizio / fine della chat.
  const chatArrowClick = (dir) => {
    const el = findChatScroller();
    if (!el) return;
    setChatArrows((a) => ({ ...a, show: true }));
    keepArrowsVisible();
    const pending = arrowClickRef.current;
    if (pending.timer && pending.dir === dir) {
      clearTimeout(pending.timer);
      arrowClickRef.current = { dir: null, timer: null };
      el.scrollTo({ top: dir === "up" ? 0 : el.scrollHeight, behavior: "smooth" });
      return;
    }
    clearTimeout(pending.timer);
    const timer = setTimeout(() => {
      arrowClickRef.current = { dir: null, timer: null };
      const step = Math.max(80, el.clientHeight * 0.8);
      el.scrollBy({ top: dir === "up" ? -step : step, behavior: "smooth" });
    }, 250);
    arrowClickRef.current = { dir, timer };
  };

  const pieData = useMemo(() => {
    if (!account) return [];
    return Object.entries(account.categories).map(([id, c]) => ({ id, name: c.label, value: Math.max(0, c.balance), color: c.color }));
  }, [account]);

  const trendData = useMemo(() => {
    if (!account) return [];
    const txs = [...account.transactions].reverse();
    let running = 0;
    const points = [];
    txs.forEach((tx) => {
      running += tx.type === "spesa" ? -tx.amount : tx.amount;
      points.push({ label: tx.date.slice(5), value: running });
    });
    return points.slice(-20);
  }, [account]);

  const monthlyData = useMemo(() => {
    if (!account) return [];
    const byMonth = {};
    account.transactions.forEach((tx) => {
      if (tx.type === "init") return;
      const key = tx.date.slice(0, 7);
      byMonth[key] = byMonth[key] || 0;
      byMonth[key] += tx.type === "entrata" ? tx.amount : -tx.amount;
    });
    const months = Object.keys(byMonth).sort();
    return months.map((m, i) => {
      const prev = i > 0 ? byMonth[months[i - 1]] : null;
      return {
        month: new Date(m + "-01").toLocaleDateString("it-IT", { month: "short", year: "2-digit" }),
        net: Math.round(byMonth[m] * 100) / 100,
        target: prev !== null ? Math.round(prev * 1.2 * 100) / 100 : null,
        prev,
      };
    });
  }, [account]);

  const monthlyChange = useMemo(() => {
    if (monthlyData.length < 2) return null;
    const last = monthlyData[monthlyData.length - 1];
    const prevVal = last.prev;
    if (!prevVal) return null;
    return Math.round(((last.net - prevVal) / Math.abs(prevVal)) * 1000) / 10;
  }, [monthlyData]);

  // ---- Vista annuale espansa (freccetta sul grafico "Andamento mensile") ----
  const yearlyByYear = useMemo(() => {
    const map = {};
    if (!account) return map;
    account.transactions.forEach((tx) => {
      if (tx.type === "init") return;
      const year = Number(tx.date.slice(0, 4));
      const monthIdx = Number(tx.date.slice(5, 7)) - 1;
      map[year] = map[year] || Array(12).fill(0);
      map[year][monthIdx] += tx.type === "entrata" ? tx.amount : -tx.amount;
    });
    return map;
  }, [account]);

  const currentCalendarYear = new Date().getFullYear();
  const yearlyMinYear = useMemo(() => {
    const years = Object.keys(yearlyByYear).map(Number);
    return years.length ? Math.min(...years, currentCalendarYear) : currentCalendarYear;
  }, [yearlyByYear, currentCalendarYear]);

  const [showYearlyView, setShowYearlyView] = useState(false);
  const [showExportChoice, setShowExportChoice] = useState(false);
  const [yearlyViewYear, setYearlyViewYear] = useState(currentCalendarYear);

  const yearlyRows = useMemo(() => {
    const year = yearlyViewYear;
    const monthsData = yearlyByYear[year] || Array(12).fill(0);
    const prevYearData = yearlyByYear[year - 1];
    const isCurrentYear = year === currentCalendarYear;
    const currentMonthIdx = new Date().getMonth();
    return Array.from({ length: 12 }, (_, m) => {
      const future = isCurrentYear && m > currentMonthIdx;
      const value = future ? null : Math.round(monthsData[m] * 100) / 100;
      const prevRaw = m > 0 ? monthsData[m - 1] : (prevYearData ? prevYearData[11] : null);
      const hasPrev = prevRaw !== null && prevRaw !== undefined && (m > 0 || !!prevYearData);
      const label = new Date(year, m, 1).toLocaleDateString("it-IT", { month: "short" });
      return { month: label, value, prev: hasPrev ? prevRaw : null, hasPrev };
    });
  }, [yearlyByYear, yearlyViewYear, currentCalendarYear]);

  const renderYearDot = (props) => {
    const { cx, cy, payload } = props;
    if (payload.value === null || payload.value === undefined) return null;
    const grew = payload.hasPrev && !(payload.prev === 0 && payload.value === 0) && payload.value >= payload.prev * 1.2;
    return <circle key={`dot-${payload.month}`} cx={cx} cy={cy} r={4.5} fill={grew ? "#2ECC71" : t.accent} stroke={t.surfaceRow} strokeWidth={1.5} />;
  };

  if (!loading && account && account.lock && unlockedId !== account.id && !showLanguagePicker) {
    return (
      <LockScreen account={account} accounts={accounts} unlockedId={unlockedId} t={t} fs={fs} ui={ui}
        onUnlock={() => setUnlockedId(account.id)}
        onRecovered={() => removeAccountLock(account.id)}
        onSwitch={(id) => persistAccounts(accounts, id)} />
    );
  }

  if (loading) {
    return <div style={{ minHeight: "100vh", background: "#10142A", display: "flex", alignItems: "center", justifyContent: "center", color: t.textMuted, fontFamily: "Inter, sans-serif" }}>caricamento di Finbar…</div>;
  }

  return (
    <div style={{ minHeight: "100vh", background: t.bgGrad, color: t.textStrong, fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column", transition: "background 0.3s" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Sora:wght@500;600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        ::placeholder { color: ${t.textMuted}; }
        button { font-family: inherit; }
        button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid ${t.accent}; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
        .num { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
        .display { font-family: 'Sora', sans-serif; }
        .icon-btn { background: none; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; color: inherit; }
        .scrollbar::-webkit-scrollbar { width: 6px; }
        .scrollbar::-webkit-scrollbar-thumb { background: ${t.surfaceBorder}; border-radius: 3px; }
        @keyframes pulseMic { 0%,100% { box-shadow: 0 0 0 0 ${t.accent}66; } 50% { box-shadow: 0 0 0 8px ${t.accent}00; } }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .in { animation: fadeUp 0.18s ease-out; }
        .tab-btn { display: flex; flex-direction: column; align-items: center; gap: 3px; flex: 1; padding: 10px 0 6px; background: none; border: none; cursor: pointer; }
      `}</style>

      {updateAvailable && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 50, display: "flex", justifyContent: "center", padding: "10px 12px", pointerEvents: "none" }}>
          <div style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 10, background: t.accent, color: t.onAccent, borderRadius: 12, padding: "9px 10px 9px 14px", fontSize: fs(12.5), fontWeight: 600, boxShadow: "0 4px 14px rgba(0,0,0,0.35)" }}>
            <RefreshCw size={14} />
            <span>{ui.updateAvailable}</span>
            <button onClick={applyUpdate} style={{ background: "rgba(0,0,0,0.18)", border: "none", borderRadius: 8, padding: "6px 10px", color: t.onAccent, fontSize: fs(12), fontWeight: 700, cursor: "pointer" }}>
              {ui.updateBtn}
            </button>
          </div>
        </div>
      )}

      {/* ===== Header ===== */}
      <div style={{ padding: "20px 18px 14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 24, fontWeight: 800, letterSpacing: "0.04em", fontFamily: "'Cinzel', serif", color: t.accent2, textShadow: `0 0 18px ${t.accent}40` }}>
            <LightningIcon size={18} color={t.accent} />
            FINBAR
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="icon-btn" onClick={() => setShowSettings(true)} aria-label="Impostazioni" style={{ width: 34, height: 34, borderRadius: 10, background: t.surface }}>
              <Settings size={16} color={t.textMuted} />
            </button>
          </div>
        </div>

        {account && (
          <button
            onClick={() => setShowAccountSwitcher(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, background: t.surface, border: `1px solid ${t.surfaceBorder}`, borderRadius: 20, padding: "6px 12px 6px 10px", color: t.textPrimary, fontSize: fs(13), cursor: "pointer" }}
          >
            <Wallet size={13} color={t.accent} />
            {account.name}
            <ChevronDown size={13} />
          </button>
        )}
      </div>

      {!account ? (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <button onClick={() => setShowNewAccount(true)} style={{ background: t.accent, color: t.onAccent, border: "none", padding: "14px 22px", borderRadius: 12, fontWeight: 700, cursor: "pointer" }}>
            + Crea il tuo primo conto
          </button>
        </div>
      ) : (
        <>
          {/* ===== Dashboard tab ===== */}
          {tab === "dash" && (
            <div className="scrollbar" style={{ flex: 1, overflowY: "auto", padding: "0 18px 18px" }}>
              {dailyRecap && dailyRecap.accountId === account.id && (
                <div
                  onClick={() => dismissDailyRecap(true)}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, background: `${t.accent}18`, border: `1px solid ${t.accent}55`, borderRadius: 12, padding: "10px 12px", marginTop: 14, marginBottom: 2, cursor: "pointer" }}
                >
                  <span style={{ fontSize: fs(12), color: t.textStrong, lineHeight: 1.4 }}>
                    {(T[appLanguage] || T.it).dailyRecapBanner(dailyRecap.net, dailyRecap.balance, dailyRecap.currency)}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); dismissDailyRecap(false); }}
                    className="icon-btn"
                    aria-label="Dismiss"
                    style={{ color: t.textMuted, flexShrink: 0 }}
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
              {budgetAlerts.filter((a) => a.accountId === account.id).slice(0, 3).map((a) => {
                const cur = account.currency;
                const title = a.kind === "clamp" ? fillTpl(ui.bdAlertClampTitle, { cat: a.label }) : a.pct >= 100 ? fillTpl(ui.bdAlertTitleFull, { cat: a.label }) : fillTpl(ui.bdAlertTitle, { cat: a.label, p: a.pct });
                const body = a.kind === "clamp"
                  ? fillTpl(ui.bdAlertClamp, { old: currency(a.oldAmount, cur), new: currency(a.newAmount, cur), p: Math.round(BUDGET_MAX_SHARE * 100) })
                  : a.spent > a.budget + 0.005 ? fillTpl(ui.bdAlertBodyOver, { spent: currency(a.spent, cur), budget: currency(a.budget, cur), over: currency(a.spent - a.budget, cur) })
                  : a.left <= 0.005 ? fillTpl(ui.bdAlertBodyZero, { spent: currency(a.spent, cur), budget: currency(a.budget, cur) })
                  : fillTpl(ui.bdAlertBody, { spent: currency(a.spent, cur), budget: currency(a.budget, cur), left: currency(a.left, cur) });
                const col = a.kind === "clamp" ? t.accent : a.pct >= 100 ? "#FF7A6B" : a.pct >= 75 ? "#F0B429" : t.accent;
                return (
                  <div key={a.uid} onClick={() => { setSettingsSection("budget"); setShowSettings(true); }} style={{ display: "flex", alignItems: "flex-start", gap: 10, background: `${col}18`, border: `1px solid ${col}66`, borderRadius: 12, padding: "10px 12px", marginTop: 12, cursor: "pointer" }}>
                    <Target size={16} color={col} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: fs(12.5), fontWeight: 700, color: t.textStrong }}>{title}</div>
                      <div style={{ fontSize: fs(12), color: t.textPrimary, lineHeight: 1.45, marginTop: 2 }}>{body}</div>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); setBudgetAlerts((prev) => prev.filter((x) => x.uid !== a.uid)); }} className="icon-btn" aria-label="Dismiss" style={{ color: t.textMuted, flexShrink: 0 }}><X size={15} /></button>
                  </div>
                );
              })}
              {account && hasBudget(account) && (
                <BudgetCard info={budgetRows(account, todayLocal)} currency={account.currency} t={t} fs={fs} title={ui.bdCardTitle} upLabel={trUI.scrollUpAria} downLabel={trUI.scrollDownAria}
                  periodText={`${formatDueDate(budgetRows(account, todayLocal).period.start, appLanguage)} – ${formatDueDate(budgetRows(account, todayLocal).period.end, appLanguage)}`}
                  onOpen={() => { setSettingsSection("budget"); setShowSettings(true); }} />
              )}
              {account && dueList.length > 0 && (
                <div style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 14, padding: "10px 12px 6px", marginTop: 14, marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontSize: fs(12), color: t.textMuted, display: "flex", alignItems: "center", gap: 6 }}><Calendar size={13} /> {trUI.duesCardTitle}</span>
                    <button onClick={() => { setSettingsSection("dues"); setShowSettings(true); }} style={{ background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: fs(11.5), fontWeight: 600, padding: 0 }}>{trUI.duesSeeAll}</button>
                  </div>
                  {dueList.slice(0, 3).map((d) => {
                    const days = daysBetweenISO(todayLocal, d.date);
                    const rate = dueRate(d);
                    return (
                      <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: `1px solid ${t.surfaceBorder}` }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: fs(13), fontWeight: 600, color: t.textPrimary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.label}</div>
                          <div style={{ fontSize: fs(11), color: days < 0 ? "#FF7A6B" : t.textMuted }}>
                            {dueWhenText(days, trUI)}{rate ? ` · ${trUI.duesRateInfo(rate.k, rate.total, rate.left, currency(rate.leftAmount, account.currency))}` : ""}
                          </div>
                        </div>
                        <span className="num" style={{ fontSize: fs(13), fontWeight: 700, color: d.type === "entrata" ? "#2ECC71" : "#FF7A6B" }}>{d.type === "entrata" ? "+" : "−"}{currency(d.amount, account.currency)}</span>
                        <button onClick={() => payDueNow(d.id)} style={{ background: t.accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "6px 10px", fontWeight: 700, fontSize: fs(11.5), cursor: "pointer", flexShrink: 0 }}>
                          {d.type === "entrata" ? trUI.duesReceivedBtn : trUI.duesPaidBtn}
                        </button>
                      </div>
                    );
                  })}
                  {dueList.length > 3 && <div style={{ fontSize: fs(11), color: t.textMuted, padding: "4px 0 6px" }}>+{dueList.length - 3}</div>}
                </div>
              )}
              <div ref={tourBalanceRef} style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 18, padding: "22px 20px", marginBottom: 16, position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", top: -40, right: -40, width: 140, height: 140, borderRadius: "50%", background: `${t.accent}22`, filter: "blur(10px)" }} />
                <div style={{ fontSize: fs(12), color: t.textMuted, marginBottom: 6, position: "relative" }}>{ui.totalBalance} · {account.name}</div>
                <div className="num display" style={{ fontSize: fs(38), fontWeight: 700, color: account.totalBalance >= 0 ? t.textStrong : "#FF7A6B", position: "relative" }}>
                  {currency(account.totalBalance, account.currency)}
                </div>
                {trendData.length > 1 && (
                  <div style={{ height: 60, marginTop: 10 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData}>
                        <defs>
                          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={t.accent} stopOpacity={0.5} />
                            <stop offset="100%" stopColor={t.accent} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <Area type="monotone" dataKey="value" stroke={t.accent} strokeWidth={2} fill="url(#trendFill)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                  <button onClick={() => setShowForm(true)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: t.accent, color: t.onAccent, border: "none", padding: "10px 0", borderRadius: 10, fontWeight: 700, fontSize: fs(13), cursor: "pointer" }}>
                    <Plus size={15} /> {ui.btnEntry}
                  </button>
                  <button onClick={() => setShowTransfer(true)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: t.surfaceAlt, color: t.textPrimary, border: `1px solid ${t.surfaceAltBorder}`, padding: "10px 0", borderRadius: 10, fontWeight: 600, fontSize: fs(13), cursor: "pointer" }}>
                    <ArrowLeftRight size={14} /> {ui.btnTransfer}
                  </button>
                </div>
              </div>

              {pieData.some((d) => d.value > 0) && (
                <div ref={tourPieRef} style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 18, padding: "18px 16px", marginBottom: 16 }}>
                  <div style={{ fontSize: fs(12), color: t.textMuted, marginBottom: 8 }}>{ui.byCategory}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <div style={{ width: 110, height: 110, flexShrink: 0 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} dataKey="value" innerRadius={32} outerRadius={52} paddingAngle={3}>
                            {pieData.map((d, i) => (
                              <Cell
                                key={i}
                                fill={d.color}
                                stroke="none"
                                style={{ cursor: "pointer", outline: "none" }}
                                onClick={() => setHighlightedCatId((prev) => (prev === d.id ? null : d.id))}
                              />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                      {Object.entries(account.categories).map(([id, c]) => (
                        <div
                          key={id}
                          onClick={() => setHighlightedCatId((prev) => (prev === id ? null : id))}
                          style={{
                            display: "flex", alignItems: "center", gap: 7, fontSize: fs(12.5),
                            padding: "4px 7px", borderRadius: 8, cursor: "pointer",
                            border: `1.5px solid ${highlightedCatId === id ? c.color : "transparent"}`,
                            transition: "border-color 0.15s",
                          }}
                        >
                          <div style={{ width: 7, height: 7, borderRadius: "50%", background: c.color, flexShrink: 0 }} />
                          <span style={{ flex: 1, color: t.textPrimary }}>{c.label}</span>
                          <span className="num" style={{ color: t.textMuted }}>{currency(c.balance, account.currency)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div style={{ fontSize: fs(12), color: t.textMuted, margin: "0 2px 8px" }}>{ui.recentTx}</div>
              {account.transactions.slice(0, 6).map((tx) => (
                <div key={tx.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 4px", borderBottom: `1px solid ${t.surfaceBorder}` }}>
                  {tx.type === "entrata" ? <TrendingUp size={15} color="#2ECC71" /> : tx.type === "spesa" ? <TrendingDown size={15} color="#FF7A6B" /> : <Wallet size={15} color={t.textMuted} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: fs(13.5), color: t.textStrong }}>{tx.category}</div>
                    {tx.note && <div style={{ fontSize: fs(11.5), color: t.textMuted }}>{tx.note}</div>}
                  </div>
                  <div className="num" style={{ fontSize: fs(13.5), fontWeight: 600, color: tx.type === "entrata" ? "#2ECC71" : tx.type === "spesa" ? "#FF7A6B" : t.textMuted }}>
                    {tx.type === "spesa" ? "−" : tx.type === "entrata" ? "+" : ""}{currency(tx.amount, tx.currency || account.currency)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ===== Chat tab ===== */}
          {tab === "chat" && (
            <>
              <div ref={chatWrapRef} style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
              <div ref={scrollRef} onScroll={() => handleChatScroll("scroll")} onTouchMove={() => handleChatScroll("touch")} onWheel={() => handleChatScroll("wheel")} className="scrollbar" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                {archivedCount > 0 && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 12, padding: "8px 12px", fontSize: fs(12), color: t.textMuted }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Archive size={13} /> {trUI.archivedBanner(archivedCount)}</span>
                    <span style={{ display: "flex", gap: 14 }}>
                      {showArchived && (
                        <button onClick={() => (confirmDelArchived ? deleteArchived() : setConfirmDelArchived(true))} style={{ background: "none", border: "none", color: confirmDelArchived ? "#e5534b" : t.textMuted, cursor: "pointer", fontSize: fs(12), fontWeight: 600, padding: 0 }}>{confirmDelArchived ? trUI.archivedDeleteSure : trUI.archivedDelete}</button>
                      )}
                      {showArchived && (
                        <button onClick={restoreArchived} style={{ background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: fs(12), fontWeight: 600, padding: 0 }}>{trUI.archivedRestore}</button>
                      )}
                      <button onClick={() => { setShowArchived(!showArchived); setConfirmDelArchived(false); }} style={{ background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: fs(12), fontWeight: 600, padding: 0 }}>{showArchived ? trUI.archivedHide : trUI.archivedShow}</button>
                    </span>
                  </div>
                )}
                {visibleChat.length === 0 && (
                  <div style={{ textAlign: "center", color: t.textMuted, fontSize: fs(13), marginTop: 30, lineHeight: 1.7 }}>
                    {ui.chatEmpty1} <span style={{ color: t.textMuted, fontStyle: "italic" }}>{ui.chatEmptyExample}</span><br />
                    {ui.chatEmpty2}<br />
                    <span style={{ fontSize: fs(12), opacity: 0.85 }}>{ui.chatEmptySetBalance} <span style={{ fontStyle: "italic" }}>{ui.chatEmptySetBalanceExample}</span></span>
                  </div>
                )}
                {visibleChat.map((m, i) => {
                  const msgIdx = messages.indexOf(m);
                  const selected = selectedMsgIdx === msgIdx;
                  return (
                  <div key={i} className="in" style={{ display: "flex", flexDirection: "column", alignItems: m.role === "user" ? "flex-end" : "flex-start", gap: 5, opacity: m.archived ? 0.6 : 1 }}>
                    <div onClick={() => setSelectedMsgIdx(selected ? null : msgIdx)} style={{
                      outline: selected ? `1.5px dashed ${t.accent}` : "none", outlineOffset: 2,
                      whiteSpace: "pre-line",
                      maxWidth: "82%", padding: "9px 13px", borderRadius: 15,
                      borderBottomRightRadius: m.role === "user" ? 4 : 15,
                      borderBottomLeftRadius: m.role === "user" ? 15 : 4,
                      background: m.role === "user" ? t.surfaceAlt : (m.kind === "tip" ? `${t.accent}22` : `${t.accent}18`),
                      border: m.role === "assistant" ? (m.kind === "tip" ? `1.5px solid ${t.accent}` : `1px solid ${t.accent}40`) : "none",
                      boxShadow: m.kind === "tip" ? `0 0 8px ${t.accent}A0, 0 0 20px ${t.accent}50` : "none",
                      position: m.kind === "tip" ? "relative" : undefined,
                      fontSize: fs(14), lineHeight: 1.5,
                    }}>
                      {m.kind === "tip" && (
                        <>
                          <span style={{ position: "absolute", top: -14, left: -6, fontSize: fs(19), fontWeight: 800, color: t.accent, textShadow: `0 0 6px ${t.accent}` }}>!!!</span>
                          <span style={{ position: "absolute", bottom: -14, right: -6, fontSize: fs(19), fontWeight: 800, color: t.accent, textShadow: `0 0 6px ${t.accent}` }}>!!!</span>
                        </>
                      )}
                      {m.content}
                      {m.txOk && <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 5, fontSize: fs(11), color: "#2ECC71" }}><Check size={11} /> Registrato</div>}
                      {m.role === "assistant" && (
                        <button onClick={(e) => { e.stopPropagation(); speak(m.content); }} className="icon-btn" style={{ marginTop: 5, color: t.textMuted }} aria-label="Ascolta">
                          <Volume2 size={12} />
                        </button>
                      )}
                    </div>
                    {selected && !m.archived && (
                      <button onClick={() => archiveUpTo(msgIdx)} style={{ display: "flex", alignItems: "center", gap: 6, background: t.surfaceAlt, border: `1px solid ${t.surfaceAltBorder}`, borderRadius: 14, padding: "5px 11px", color: t.textStrong, cursor: "pointer", fontSize: fs(11.5), fontWeight: 600 }}>
                        <Archive size={12} />
                        {trUI.archiveFromHere}
                      </button>
                    )}
                  </div>
                  );
                })}

                {pendingReceipt && (
                  <div className="in" style={{ alignSelf: "flex-start", maxWidth: "88%", background: t.surfaceRow, border: `1px solid ${t.accent}55`, borderRadius: 14, padding: 14 }}>
                    <div style={{ fontSize: fs(12), color: t.textMuted, marginBottom: 6 }}>📷 Scontrino letto</div>
                    <div className="num" style={{ fontSize: fs(20), fontWeight: 700, marginBottom: 2 }}>{currency(pendingReceipt.amount, account.currency)}</div>
                    <div style={{ fontSize: fs(13), color: t.textPrimary, marginBottom: 12 }}>{pendingReceipt.note} · {account.categories[pendingReceipt.category]?.label || pendingReceipt.category}</div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={confirmReceipt} style={{ flex: 1, background: t.accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "8px 0", fontWeight: 700, fontSize: fs(12.5), cursor: "pointer" }}>{(T[appLanguage] || T.it).confirm}</button>
                      <button onClick={() => setPendingReceipt(null)} style={{ flex: 1, background: t.surfaceAlt, color: t.textPrimary, border: `1px solid ${t.surfaceAltBorder}`, borderRadius: 8, padding: "8px 0", fontWeight: 600, fontSize: fs(12.5), cursor: "pointer" }}>{(T[appLanguage] || T.it).cancel}</button>
                    </div>
                  </div>
                )}

                {pendingCategoryChoice && (
                  <div className="in" style={{ alignSelf: "flex-start", maxWidth: "88%", background: t.surfaceRow, border: `1px solid ${t.accent}55`, borderRadius: 14, padding: 14 }}>
                    <div style={{ fontSize: fs(12), color: t.textMuted, marginBottom: 10 }}>{(T[appLanguage] || T.it).chooseCategory}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                      {Object.entries(account.categories).map(([id, c]) => (
                        <button key={id} onClick={() => resolveCategoryChoice(id)} style={{ display: "flex", alignItems: "center", gap: 5, background: t.surfaceAlt, border: `1px solid ${c.color}55`, borderRadius: 20, padding: "6px 12px", color: t.textStrong, fontSize: fs(12), cursor: "pointer" }}>
                          <div style={{ width: 6, height: 6, borderRadius: "50%", background: c.color }} /> {c.label}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => resolveCategoryChoice("TUTTE")} style={{ width: "100%", background: t.accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "8px 0", fontWeight: 700, fontSize: fs(12.5), cursor: "pointer", marginBottom: 6 }}>
                      {(T[appLanguage] || T.it).splitAll}
                    </button>
                    <button onClick={() => setPendingCategoryChoice(null)} style={{ width: "100%", background: "none", border: `1px solid ${t.surfaceAltBorder}`, borderRadius: 8, padding: "8px 0", color: t.textMuted, fontSize: fs(12), cursor: "pointer" }}>{(T[appLanguage] || T.it).cancel}</button>
                  </div>
                )}

                {sending && <div style={{ fontSize: fs(13), color: t.textMuted }}>{(T[appLanguage] || T.it).thinking}</div>}
              </div>

              {/* freccette di scorrimento: appaiono solo mentre scorri */}
              <div style={{ position: "fixed", zIndex: 30, right: 6, top: "50%", transform: "translateY(-50%)", display: "flex", flexDirection: "column", gap: 6, opacity: chatArrows.show ? 1 : 0, pointerEvents: chatArrows.show ? "auto" : "none", transition: "opacity .25s" }}>
                {[
                  { dir: "up", Icon: ChevronUp, hidden: chatArrows.atTop, label: trUI.scrollUpAria },
                  { dir: "down", Icon: ChevronDown, hidden: chatArrows.atBottom, label: trUI.scrollDownAria },
                ].map(({ dir, Icon, hidden, label }) => (
                  <button
                    key={dir}
                    aria-label={label}
                    onClick={() => chatArrowClick(dir)}
                    style={{ width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: `${t.surface}E6`, border: `1px solid ${t.surfaceBorder}`, color: t.textMuted, cursor: "pointer", padding: 0, touchAction: "manipulation", opacity: hidden ? 0 : 0.9, pointerEvents: hidden ? "none" : "auto", transition: "opacity .2s" }}
                  >
                    <Icon size={18} />
                  </button>
                ))}
              </div>
              </div>

              {error && <div style={{ padding: "0 16px", color: "#FF7A6B", fontSize: fs(12), marginBottom: 4 }}>{error}</div>}

              <div style={{ display: "flex", gap: 7, padding: "10px 14px 16px", borderTop: `1px solid ${t.surfaceBorder}`, alignItems: "flex-end" }}>
                <input ref={fileInputRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={handleFile} />
                <button onClick={() => fileInputRef.current?.click()} className="icon-btn" aria-label="Scatta scontrino" style={{ width: 40, height: 40, borderRadius: 10, background: t.surface, flexShrink: 0 }}>
                  <Camera size={16} color={t.textMuted} />
                </button>
                {voiceSupported && (
                  <button
                    onClick={() => { if (!listening) toggleMic(); }}
                    disabled={listening}
                    aria-label="Parla"
                    className="icon-btn"
                    style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0, background: listening ? t.surface : t.surface, color: listening ? t.textMuted : t.textMuted, opacity: listening ? 0.5 : 1 }}
                  >
                    <Mic size={16} />
                  </button>
                )}
                {voiceSupported && listening && (
                  <button
                    onClick={() => toggleMic()}
                    aria-label="Ferma registrazione"
                    className="icon-btn"
                    style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0, background: "#E85D4A", color: "#fff", animation: "pulseMic 1.4s infinite" }}
                  >
                    <MicOff size={16} />
                  </button>
                )}
                <textarea
                  ref={tourChatInputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder={listening ? (T[appLanguage] || T.it).listening : (T[appLanguage] || T.it).placeholder}
                  rows={1}
                  style={{ flex: 1, resize: "none", background: t.surface, border: `1px solid ${t.surfaceBorder}`, borderRadius: 10, padding: "10px 12px", color: t.textStrong, fontSize: fs(14) }}
                />
                <button onClick={send} disabled={sending || !input.trim()} className="icon-btn" aria-label="Invia" style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0, background: input.trim() && !sending ? t.accent : t.surface, color: input.trim() && !sending ? t.onAccent : t.textMuted }}>
                  <Send size={16} />
                </button>
              </div>
            </>
          )}

          {/* ===== History tab ===== */}
          {tab === "history" && (
            <div ref={tourHistoryRef} className="scrollbar" style={{ flex: 1, overflowY: "auto", padding: "6px 18px 18px" }}>
              {account.transactions.length === 0 && <div style={{ textAlign: "center", color: t.textMuted, fontSize: fs(13), marginTop: 40 }}>{ui.historyEmpty}</div>}
              {account.transactions.length > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  {undoCheck(accounts, activeId) === "ok" ? (
                    <button
                      onClick={() => setShowUndoConfirm(true)}
                      style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, padding: "6px 10px", color: t.textMuted, cursor: "pointer", fontSize: fs(11.5) }}
                    >
                      <RotateCcw size={13} />
                      {trUI.undoBtn}
                    </button>
                  ) : <span />}
                  <button
                    onClick={() => setShowExportChoice(true)}
                    style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, padding: "6px 10px", color: t.textMuted, cursor: "pointer", fontSize: fs(11.5) }}
                  >
                    <Download size={13} />
                    {ui.exportHistory}
                  </button>
                </div>
              )}
              {account.transactions.map((tx) => (
                <div key={tx.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 4px", borderBottom: `1px solid ${t.surfaceBorder}` }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: fs(13.5) }}>{tx.category}</div>
                    <div style={{ fontSize: fs(11.5), color: t.textMuted }}>{tx.date}{tx.note ? " · " + tx.note : ""}</div>
                  </div>
                  <div className="num" style={{ fontSize: fs(13.5), fontWeight: 600, color: tx.type === "entrata" ? "#2ECC71" : tx.type === "spesa" ? "#FF7A6B" : t.textMuted }}>
                    {tx.type === "spesa" ? "−" : tx.type === "entrata" ? "+" : ""}{currency(tx.amount, tx.currency || account.currency)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ===== Bottom nav ===== */}
          <div style={{ display: "flex", borderTop: `1px solid ${t.surfaceBorder}`, background: t.surfaceDeep }}>
            {[
              { id: "dash", label: ui.tabDashboard, icon: LayoutGrid },
              { id: "chat", label: ui.tabChat, icon: MessageCircle },
              { id: "history", label: ui.tabHistory, icon: History },
            ].map(({ id, label, icon: Icon }) => (
              <button key={id} className="tab-btn" onClick={() => setTab(id)} style={{ color: tab === id ? t.accent : t.textMuted }}>
                <Icon size={19} />
                <span style={{ fontSize: fs(10.5), fontWeight: 600 }}>{label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* ===== Account switcher modal ===== */}
      {showAccountSwitcher && (
        <Modal onClose={() => setShowAccountSwitcher(false)} title={ui.yourAccounts} t={t} fs={fs}>
          {Object.values(accounts).map((a) => (
            <button key={a.id} onClick={() => { persistAccounts(accounts, a.id); setShowAccountSwitcher(false); }}
              style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", background: a.id === activeId ? `${t.accent}18` : t.surface, border: `1px solid ${a.id === activeId ? t.accent : t.surfaceBorder}`, borderRadius: 10, padding: "12px 14px", marginBottom: 8, cursor: "pointer", color: t.textStrong }}>
              <span style={{ fontSize: fs(14), fontWeight: 600 }}>{a.name}</span>
              {isLockedAcc(a)
                ? <Lock size={15} color={t.textMuted} />
                : <span className="num" style={{ fontSize: fs(13), color: t.textMuted }}>{currency(a.totalBalance, a.currency)}</span>}
            </button>
          ))}
          <button onClick={() => { setShowAccountSwitcher(false); setShowNewAccount(true); }} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "none", border: `1.5px dashed ${t.surfaceAltBorder}`, borderRadius: 10, padding: "12px 0", color: t.textMuted, fontSize: fs(13.5), fontWeight: 600, cursor: "pointer", marginTop: 4 }}>
            <Plus size={14} /> {ui.newAccountBtn}
          </button>
        </Modal>
      )}

      {/* ===== Copia / condividi / importa modello di categorie ===== */}
      {modelDlg && account && (
        <div style={{ position: "relative", zIndex: 30 }}>
          <ModelDialog init={modelDlg} accounts={accounts} activeId={activeId} ui={ui} t={t} fs={fs} onApply={applyModel} onClose={() => setModelDlg(null)} />
        </div>
      )}

      {/* ===== New account modal ===== */}
      {showNewAccount && (
        <Modal onClose={() => Object.keys(accounts).length > 0 && setShowNewAccount(false)} title={newAccountMode === "create" ? ui.newAccountTitle : ui.restoreTitle} t={t} fs={fs}>
          {newAccountMode === "create" ? (
            <>
              <NewAccountForm accent={t.accent} t={t} onCreate={createAccount} ui={ui} lang={appLanguage} fs={fs} />
              <button
                onClick={() => { setNewAccountMode("restore"); setRestoreError(null); }}
                style={{ width: "100%", background: "none", border: "none", color: t.textMuted, fontSize: fs(12.5), cursor: "pointer", textAlign: "center", padding: "6px 0" }}
              >
                {ui.haveCode} <span style={{ color: t.accent, fontWeight: 600 }}>{ui.recoverData}</span>
              </button>
            </>
          ) : (
            <>
              <div style={{ fontSize: fs(12.5), color: t.textMuted, marginBottom: 12, lineHeight: 1.5 }}>
                {ui.restoreDesc} <span className="num">FNX-XXXX-XXXX-XXXX</span>)
              </div>
              <input
                value={restoreInput}
                onChange={(e) => setRestoreInput(e.target.value)}
                placeholder="FNX-XXXX-XXXX-XXXX"
                style={{ ...inputStyle(t, fs), fontFamily: "'JetBrains Mono', monospace" }}
              />
              {restoreError && <div style={{ color: "#FF7A6B", fontSize: fs(12), marginTop: -8, marginBottom: 12 }}>{restoreError}</div>}
              <button
                onClick={restoreFromCode}
                disabled={restoring || !restoreInput.trim()}
                style={{ width: "100%", background: t.accent, color: t.onAccent, border: "none", borderRadius: 10, padding: "13px 0", fontWeight: 700, fontSize: fs(14), cursor: "pointer", marginBottom: 10 }}
              >
                {restoring ? ui.restoringBtn : ui.restoreBtn}
              </button>
              <button
                onClick={() => { setNewAccountMode("create"); setRestoreError(null); }}
                style={{ width: "100%", background: "none", border: "none", color: t.textMuted, fontSize: fs(12.5), cursor: "pointer", textAlign: "center", padding: "6px 0" }}
              >
                {ui.orCreateNew} <span style={{ color: t.accent, fontWeight: 600 }}>{ui.createNewAccount}</span>
              </button>
            </>
          )}
        </Modal>
      )}

      {/* ===== Transfer modal ===== */}
      {showTransfer && account && (
        <Modal onClose={() => setShowTransfer(false)} title={ui.transferTitle} t={t} fs={fs}>
          <TransferForm accounts={accounts} lockedIds={Object.values(accounts).filter(isLockedAcc).map((a) => a.id)} fromDefault={activeId} accent={t.accent} t={t} onSubmit={transferBetween} ui={ui} fs={fs} />
        </Modal>
      )}

      {/* ===== Manual transaction form ===== */}
      {showForm && account && (
        <Modal onClose={() => setShowForm(false)} title={ui.newEntryTitle} t={t} fs={fs}>
          <TxForm account={account} accent={t.accent} t={t} onSubmit={(payload) => { commitTransaction(payload); setShowForm(false); }} ui={ui} fs={fs} />
        </Modal>
      )}

      {/* ===== Settings modal ===== */}
      {/* ===== Language picker (primo avvio) ===== */}
      {showLanguagePicker && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(8,10,20,0.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 30, padding: 24 }}>
          <div style={{ background: t.modalBg, border: `1px solid ${t.modalBorder}`, borderRadius: 18, padding: 24, width: "100%", maxWidth: 380 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <Languages size={18} color={t.accent} />
              <h2 className="display" style={{ fontSize: fs(17), fontWeight: 700, margin: 0, color: t.textStrong }}>Choose your language</h2>
            </div>
            <div style={{ fontSize: fs(12.5), color: t.textMuted, marginBottom: 16 }}>Puoi cambiarla in qualsiasi momento dalle Impostazioni.</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {Object.entries(LANGUAGES).map(([key, name]) => (
                <button key={key} onClick={() => changeLanguage(key)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "13px 16px", borderRadius: 10, border: `1.5px solid ${t.surfaceBorder}`, background: t.surfaceRow, color: t.textStrong, fontSize: fs(14.5), fontWeight: 500, cursor: "pointer" }}>
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {!showLanguagePicker && showLegalGate && (() => {
        const legal = LEGAL_TEXT[pickLang(LEGAL_LANGS, appLanguage)] || LEGAL_TEXT.it;
        const sections = legalGateTab === "privacy" ? legal.privacy : legal.terms;
        const sectionTitle = legalGateTab === "privacy" ? legal.privacyTitle : legal.termsTitle;
        return (
          <div style={{ position: "fixed", inset: 0, background: "rgba(8,10,20,0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 30, padding: 18 }}>
            <div style={{ background: t.modalBg, border: `1px solid ${t.modalBorder}`, borderRadius: 18, padding: 20, width: "100%", maxWidth: 440, maxHeight: "88vh", display: "flex", flexDirection: "column" }}>
              {legalIsUpdate && (
                <div style={{ fontSize: fs(12), color: "#F0B429", background: "rgba(240,180,41,0.08)", border: "1px solid #4A3F1E", borderRadius: 8, padding: "9px 11px", marginBottom: 12, lineHeight: 1.5, flexShrink: 0 }}>{ui.legalUpdatedNote}</div>
              )}
              <div style={{ display: "flex", gap: 8, marginBottom: 12, flexShrink: 0 }}>
                <button onClick={() => setLegalGateTab("privacy")} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: `1.5px solid ${legalGateTab === "privacy" ? t.accent : t.surfaceBorder}`, background: legalGateTab === "privacy" ? t.surfaceRow : "transparent", color: legalGateTab === "privacy" ? t.accent : t.textMuted, fontSize: fs(12.5), fontWeight: 700, cursor: "pointer" }}>
                  {ui.legalTabPrivacy}
                </button>
                <button onClick={() => setLegalGateTab("terms")} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: `1.5px solid ${legalGateTab === "terms" ? t.accent : t.surfaceBorder}`, background: legalGateTab === "terms" ? t.surfaceRow : "transparent", color: legalGateTab === "terms" ? t.accent : t.textMuted, fontSize: fs(12.5), fontWeight: 700, cursor: "pointer" }}>
                  {ui.legalTabTerms}
                </button>
              </div>
              <div style={{ flex: 1, overflowY: "auto", paddingRight: 4, marginBottom: 12 }}>
                <h2 className="display" style={{ fontSize: fs(15), fontWeight: 700, margin: "0 0 4px", color: t.textStrong }}>{sectionTitle}</h2>
                <div style={{ fontSize: fs(10.5), color: t.textMuted, marginBottom: legal.note ? 4 : 12 }}>{legal.updated}</div>
                {legal.note && <div style={{ fontSize: fs(10.5), color: "#F0B429", marginBottom: 12, fontStyle: "italic" }}>{legal.note}</div>}
                {sections.map((s, i) => (
                  <div key={i} style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: fs(12.5), fontWeight: 700, color: t.textStrong, marginBottom: 5 }}>{s.h}</div>
                    {s.p.map((para, j) => (
                      <div key={j} style={{ fontSize: fs(11.5), color: t.textPrimary, lineHeight: 1.6, marginBottom: 6 }}>{para}</div>
                    ))}
                  </div>
                ))}
              </div>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: fs(11.5), color: t.textPrimary, marginBottom: 12, cursor: "pointer", flexShrink: 0 }}>
                <input type="checkbox" checked={legalGateChecked} onChange={(e) => setLegalGateChecked(e.target.checked)} style={{ marginTop: 2, flexShrink: 0 }} />
                <span>{ui.legalCheckboxLabel}</span>
              </label>
              <button
                onClick={acceptLegal}
                disabled={!legalGateChecked}
                style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: legalGateChecked ? t.accent : t.surfaceBorder, color: legalGateChecked ? t.onAccent : t.textMuted, fontSize: fs(13.5), fontWeight: 700, cursor: legalGateChecked ? "pointer" : "not-allowed", flexShrink: 0 }}
              >
                {ui.legalContinueBtn}
              </button>
            </div>
          </div>
        );
      })()}

      {tourStep !== null && tourRect && (() => {
        const steps = TOUR_STEPS[appLanguage] || TOUR_STEPS.it;
        const step = steps[tourStep];
        if (!step) return null;
        const isLast = tourStep === steps.length - 1;
        const inSettingsCtx = ["sync", "pct", "share", "budget", "dues", "notif", "lock"].includes(step.target);
        const r = tourRect;
        const pad = 6;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const tooltipWidth = Math.min(300, vw - 24);
        let tooltipTop = r.bottom + 14;
        if (tooltipTop + 170 > vh) tooltipTop = Math.max(12, r.top - 14 - 170);
        let tooltipLeft = r.left + r.width / 2 - tooltipWidth / 2;
        tooltipLeft = Math.min(Math.max(12, tooltipLeft), vw - tooltipWidth - 12);

        return (
          <>
            {inSettingsCtx ? (
              <div onClick={(e) => e.stopPropagation()} style={{ position: "fixed", inset: 0, zIndex: 41 }} />
            ) : (
              <>
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: Math.max(0, r.top - pad), background: "rgba(6,8,16,0.78)", zIndex: 40 }} />
                <div style={{ position: "fixed", top: r.bottom + pad, left: 0, right: 0, bottom: 0, background: "rgba(6,8,16,0.78)", zIndex: 40 }} />
                <div style={{ position: "fixed", top: r.top - pad, left: 0, width: Math.max(0, r.left - pad), height: r.height + pad * 2, background: "rgba(6,8,16,0.78)", zIndex: 40 }} />
                <div style={{ position: "fixed", top: r.top - pad, left: r.right + pad, right: 0, height: r.height + pad * 2, background: "rgba(6,8,16,0.78)", zIndex: 40 }} />
              </>
            )}
            <div style={{ position: "fixed", top: r.top - pad, left: r.left - pad, width: r.width + pad * 2, height: r.height + pad * 2, border: `2px solid ${t.accent}`, borderRadius: 14, boxShadow: `0 0 0 4px ${t.accent}40`, pointerEvents: "none", zIndex: 42, transition: "top 0.2s, left 0.2s, width 0.2s, height 0.2s" }} />
            <div style={{ position: "fixed", top: tooltipTop, left: tooltipLeft, width: tooltipWidth, background: t.modalBg, border: `1px solid ${t.modalBorder}`, borderRadius: 14, padding: 16, zIndex: 43, boxShadow: "0 8px 30px rgba(0,0,0,0.4)" }}>
              <div style={{ fontSize: fs(10.5), color: t.textMuted, marginBottom: 6 }}>{tourStep + 1} / {steps.length}</div>
              <div style={{ fontSize: fs(14), fontWeight: 700, color: t.textStrong, marginBottom: 6 }}>{step.title}</div>
              <div style={{ fontSize: fs(12.5), color: t.textPrimary, lineHeight: 1.5, marginBottom: 14 }}>{step.text}</div>
              <div style={{ display: "flex", gap: 8 }}>
                {tourStep > 0 && (
                  <button onClick={tourPrev} aria-label={ui.obBack} style={{ width: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 9, border: `1.5px solid ${t.surfaceBorder}`, background: "transparent", color: t.textStrong, cursor: "pointer", padding: 0 }}>
                    <ChevronLeft size={18} />
                  </button>
                )}
                <button onClick={tourSkip} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: `1.5px solid ${t.surfaceBorder}`, background: "transparent", color: t.textMuted, fontSize: fs(12.5), fontWeight: 600, cursor: "pointer" }}>
                  {ui.obSkip}
                </button>
                <button onClick={tourNext} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: "none", background: t.accent, color: t.onAccent, fontSize: fs(12.5), fontWeight: 700, cursor: "pointer" }}>
                  {isLast ? ui.obStart : ui.obNext}
                </button>
              </div>
            </div>
          </>
        );
      })()}

      {showSettings && confirmDeleteAccount && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(8,10,20,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 40, padding: 24 }}>
          <div style={{ background: t.modalBg, border: "1.5px solid #4A2A2A", borderRadius: 18, padding: 24, width: "100%", maxWidth: 380 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Trash2 size={18} color="#FF7A6B" />
              <h2 className="display" style={{ fontSize: fs(16), fontWeight: 700, margin: 0, color: t.textStrong }}>{ui.deleteConfirmTitle}</h2>
            </div>
            <div style={{ fontSize: fs(12.5), color: "#FF9A8D", lineHeight: 1.6, marginBottom: 20, background: "rgba(255,122,107,0.08)", border: "1px solid #4A2A2A", borderRadius: 10, padding: 12 }}>
              {ui.deleteConfirmWarning}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setConfirmDeleteAccount(false)} style={{ flex: 1, padding: "12px 0", borderRadius: 10, border: `1.5px solid ${t.surfaceBorder}`, background: "transparent", color: t.textMuted, fontSize: fs(13.5), fontWeight: 500, cursor: "pointer" }}>
                {ui.deleteConfirmCancel}
              </button>
              <button
                onClick={() => { deleteAccount(account.id); setConfirmDeleteAccount(false); setShowSettings(false); }}
                style={{ flex: 1, padding: "12px 0", borderRadius: 10, border: "none", background: "#FF7A6B", color: "#1A0D0B", fontSize: fs(13.5), fontWeight: 700, cursor: "pointer" }}
              >
                {ui.deleteConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <Modal
          onClose={() => setShowSettings(false)}
          onBack={settingsSection ? () => setSettingsSection(null) : undefined}
          title={
            settingsSection === "sync" ? ui.syncCodeTitle :
            settingsSection === "language" ? ui.languageTitle :
            settingsSection === "theme" ? ui.themeTitle :
            settingsSection === "textSize" ? ui.textSizeTitle :
            settingsSection === "notifications" ? ui.notificationsTitle :
            settingsSection === "currency" ? ui.currencyTitle :
            settingsSection === "trend" ? ui.monthlyTrend :
            settingsSection === "categories" ? ui.categoriesTitle :
            settingsSection === "recurring" ? ui.recurringMenuShort :
            settingsSection === "budget" ? ui.bdMenu :
          settingsSection === "tutorial" ? ui.tutMenu :
          settingsSection === "lock" ? ui.lkMenu :
          settingsSection === "dues" ? trUI.duesMenu :
            settingsSection === "legal" ? ui.legalMenuLabel :
            ui.settingsTitle
          }
          t={t}
          fs={fs}
        >
          {settingsSection === null && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: fs(11.5), color: t.textMuted, margin: "0 2px 4px" }}>{ui.settingsMenuHint}</div>
              {[
                { key: "sync", label: ui.syncCodeTitle, icon: KeyRound },
                { key: "language", label: ui.languageTitle, icon: Languages },
                { key: "theme", label: ui.themeTitle, icon: Palette },
                { key: "textSize", label: ui.textSizeTitle, icon: Type },
                { key: "notifications", label: ui.notificationsTitle, icon: Bell },
                ...(account ? [{ key: "currency", label: ui.currencyTitle, icon: Wallet }] : []),
                ...(account && monthlyData.length > 0 ? [{ key: "trend", label: ui.monthlyTrend, icon: TrendingUp }] : []),
                ...(account ? [{ key: "categories", label: ui.categoriesTitle, icon: Tag }] : []),
                ...(account ? [{ key: "budget", label: ui.bdMenu, icon: Target }] : []),
                ...(account ? [{ key: "lock", label: ui.lkMenu, icon: Lock }] : []),
                ...(account ? [{ key: "recurring", label: ui.recurringMenuShort, icon: Repeat }] : []),
                ...(account ? [{ key: "dues", label: trUI.duesMenu, icon: Calendar }] : []),
                ...(account ? [{ key: "tutorial", label: ui.tutMenu, icon: PlayCircle }] : []),
                { key: "legal", label: ui.legalMenuLabel, icon: Shield },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => setSettingsSection(item.key)}
                  style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "13px 12px", borderRadius: 12, border: `1px solid ${t.surfaceBorder}`, background: t.surfaceRow, cursor: "pointer" }}
                >
                  <item.icon size={16} color={t.textMuted} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1, textAlign: "left", fontSize: fs(13.5), color: t.textStrong, fontWeight: 600 }}>{item.label}</span>
                  <ChevronRight size={16} color={t.textMuted} />
                </button>
              ))}
              {account && (
                <button onClick={() => setConfirmDeleteAccount(true)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "13px 12px", borderRadius: 12, border: "1.5px solid #4A2A2A", background: "transparent", color: "#FF7A6B", cursor: "pointer", marginTop: 6 }}>
                  <Trash2 size={16} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1, textAlign: "left", fontSize: fs(13.5), fontWeight: 600 }}>{ui.deleteAccount}</span>
                </button>
              )}
              <div onClick={() => setShowDiag(!showDiag)} style={{ fontSize: fs(10.5), color: t.textMuted, textAlign: "center", marginTop: 6, opacity: 0.75, cursor: "pointer" }}>Finbar · v{APP_VERSION}</div>
              {showDiag && (() => {
                const d = arrowDiag.current;
                return (
                  <div style={{ fontSize: fs(10.5), color: t.textMuted, textAlign: "center", lineHeight: 1.6, fontFamily: "monospace", background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 10, padding: "8px 10px" }}>
                    scroll {d.scroll} · tocco {d.touch} · rotella {d.wheel} · controllo {d.poll}<br />
                    ignorati {d.ignored} · mostrate {d.shown}<br />
                    scorre: {d.lastScroller} {d.lastPos}/{d.lastMax}
                  </div>
                );
              })()}
            </div>
          )}

          {settingsSection === "sync" && (
            <>
              <div style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 12, padding: 14, marginBottom: 10 }}>
                <div style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 8, lineHeight: 1.5 }}>
                  {ui.syncCodeDesc}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    ref={codeInputRef}
                    readOnly
                    value={syncCode || "…"}
                    onFocus={(e) => e.target.select()}
                    className="num"
                    style={{ flex: 1, background: t.surfaceDeep, border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, padding: "10px 12px", fontSize: fs(13.5), letterSpacing: "0.03em", color: t.textStrong }}
                  />
                  <button onClick={copySyncCode} className="icon-btn" aria-label="Copy code" style={{ width: 40, height: 40, borderRadius: 8, background: copied ? "#2ECC71" : t.surfaceAlt, border: `1px solid ${t.surfaceAltBorder}`, flexShrink: 0, color: copied ? t.onAccent : t.textPrimary }}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
                <div style={{ fontSize: fs(10.5), color: "#576073", marginTop: 6 }}>{ui.copyFallback}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 8, fontSize: fs(11), color: syncStatus === "error" ? "#FF7A6B" : syncStatus === "syncing" ? "#F0B429" : t.textMuted }}>
                  {syncStatus === "syncing" ? <RefreshCw size={11} /> : <Cloud size={11} />}
                  {syncStatus === "synced" && ui.syncedLabel}
                  {syncStatus === "syncing" && ui.syncingLabel}
                  {syncStatus === "error" && ui.syncErrorLabel}
                  {syncStatus === "idle" && ui.syncIdleLabel}
                </div>
              </div>

              <div style={{ background: t.surfaceRow, border: `1.5px dashed ${t.surfaceAltBorder}`, borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 8 }}>{ui.haveCodeOtherDevice}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={restoreInput}
                    onChange={(e) => setRestoreInput(e.target.value)}
                    placeholder="FNX-XXXX-XXXX-XXXX"
                    style={{ flex: 1, background: t.surfaceDeep, border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, padding: "9px 11px", color: t.textStrong, fontSize: fs(12.5), fontFamily: "'JetBrains Mono', monospace" }}
                  />
                  <button onClick={restoreFromCode} disabled={restoring || !restoreInput.trim()} style={{ background: t.accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "0 16px", fontWeight: 700, fontSize: fs(12.5), cursor: "pointer" }}>
                    {restoring ? "…" : ui.recoverBtn}
                  </button>
                </div>
                {restoreError && <div style={{ color: "#FF7A6B", fontSize: fs(11.5), marginTop: 6 }}>{restoreError}</div>}
              </div>
            </>
          )}

          {settingsSection === "language" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {Object.entries(LANGUAGES).map(([key, name]) => (
                <button key={key} onClick={() => changeLanguage(key)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${appLanguage === key ? t.accent : t.surfaceBorder}`, background: t.surfaceRow, cursor: "pointer" }}>
                  <span style={{ fontSize: fs(12.5), color: appLanguage === key ? t.accent : t.textStrong }}>{name}</span>
                </button>
              ))}
            </div>
          )}

          {settingsSection === "theme" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {Object.entries(THEMES).map(([key, th]) => (
                <button key={key} onClick={() => changeTheme(key)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${themeKey === key ? th.accent : t.surfaceBorder}`, background: t.surfaceRow, cursor: "pointer" }}>
                  <div style={{ width: 16, height: 16, borderRadius: "50%", background: th.accent }} />
                  <span style={{ fontSize: fs(12.5), color: t.textStrong }}>{th.name}</span>
                </button>
              ))}
            </div>
          )}

          {settingsSection === "textSize" && (
            <div>
              <div style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 12, lineHeight: 1.5 }}>{ui.textSizeDesc}</div>
              <div style={{ background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 12, padding: 14, marginBottom: 14, textAlign: "center" }}>
                <div style={{ fontSize: fs(12), color: t.textMuted }}>{ui.totalBalance}</div>
                <div className="num" style={{ fontSize: fs(24), fontWeight: 700, color: t.textStrong, marginTop: 4 }}>
                  {currency(1234.56, account?.currency || "EUR")}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {TEXT_SCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => changeTextScale(opt)}
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${textScale === opt ? t.accent : t.surfaceBorder}`, background: t.surfaceRow, cursor: "pointer" }}
                  >
                    <span style={{ fontSize: fs(12.5), color: textScale === opt ? t.accent : t.textStrong, fontWeight: textScale === opt ? 700 : 500 }}>
                      {Math.round(opt * 100)}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {settingsSection === "notifications" && (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 12, padding: 14 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: fs(13), fontWeight: 600, color: t.textStrong, marginBottom: 4 }}>{ui.notificationsRecapLabel}</div>
                  <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{ui.notificationsRecapDesc}</div>
                </div>
                <button
                  onClick={() => changeRecapEnabled(!recapEnabled)}
                  aria-label={recapEnabled ? ui.notifOn : ui.notifOff}
                  style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 13, border: "none", cursor: "pointer", background: recapEnabled ? t.accent : t.surfaceBorder, position: "relative", transition: "background 0.15s" }}
                >
                  <div style={{ position: "absolute", top: 3, left: recapEnabled ? 23 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
                </button>
              </div>
              {recapEnabled && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 10, padding: "0 2px" }}>
                  <span style={{ fontSize: fs(12.5), color: t.textStrong }}>{ui.notifMinHourLabel}</span>
                  <select
                    value={recapMinHour}
                    onChange={(e) => changeRecapMinHour(Number(e.target.value))}
                    style={{ ...selectStyle(t, fs), width: "auto", marginBottom: 0, padding: "8px 10px" }}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
                    ))}
                  </select>
                </div>
              )}

              {(
                <div ref={tourNotifRef} style={{ marginTop: 10, background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 12, padding: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: fs(13), fontWeight: 600, color: t.textStrong, marginBottom: 4 }}>{trUI.pushLabel}</div>
                      <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{pushOn ? trUI.pushActiveNote(recapMinHour) : trUI.pushDesc}</div>
                    </div>
                    {renderToggle(pushOn, handlePushToggle, pushOn ? ui.notifOn : ui.notifOff, pushBusy || (!pushOn && !!pushBlocked))}
                  </div>

                  {!pushOn && pushBlocked && (
                    <div style={{ marginTop: 10, fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.55 }}>
                      {pushBlocked === "ios-install" ? trUI.pushIosInstall : pushBlocked === "unsupported" ? trUI.pushUnsupported : pushBlocked === "need-sync" ? trUI.pushNeedSync : trUI.pushDenied}
                      {pushBlocked === "need-sync" && (
                        <button onClick={() => setSettingsSection("sync")} style={{ display: "block", marginTop: 8, background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: fs(12), fontWeight: 600, padding: 0 }}>{trUI.pushGoSync}</button>
                      )}
                    </div>
                  )}

                  {showPushIntro && !pushOn && !pushBlocked && (
                    <div style={{ marginTop: 10, background: t.surfaceAlt, border: `1px solid ${t.surfaceAltBorder}`, borderRadius: 10, padding: 12 }}>
                      <div style={{ fontSize: fs(11.5), color: t.textStrong, lineHeight: 1.55, marginBottom: braveBrowser ? 8 : 10 }}>{trUI.pushIntro}</div>
                      {braveBrowser && <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.55, marginBottom: 10 }}>{trUI.pushBrave}</div>}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <button onClick={() => setShowPushIntro(false)} style={{ padding: "10px 8px", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surfaceRow, color: t.textStrong, cursor: "pointer", fontSize: fs(12.5), fontWeight: 600 }}>{trUI.pushCancel}</button>
                        <button onClick={enablePush} disabled={pushBusy} style={{ padding: "10px 8px", borderRadius: 10, border: "none", background: t.accent, color: "#fff", cursor: pushBusy ? "default" : "pointer", opacity: pushBusy ? 0.6 : 1, fontSize: fs(12.5), fontWeight: 700 }}>{trUI.pushActivate}</button>
                      </div>
                    </div>
                  )}

                  {pushError && (
                    <div style={{ marginTop: 10, fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.55 }}>{pushError === "brave" ? trUI.pushBrave : trUI.pushError}</div>
                  )}

                  {pushOn && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${t.surfaceBorder}` }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
                        <span style={{ fontSize: fs(12.5), fontWeight: 600, color: t.textStrong }}>{trUI.pushHourLabel}</span>
                        <select
                          value={recapMinHour}
                          onChange={(e) => changeRecapMinHour(Number(e.target.value))}
                          style={{ ...selectStyle(t, fs), width: "auto", marginBottom: 0, padding: "8px 10px" }}
                        >
                          {Array.from({ length: 24 }, (_, h) => (
                            <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: fs(12.5), fontWeight: 600, color: t.textStrong, marginBottom: 3 }}>{trUI.pushDuesLabel}</div>
                          <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{trUI.pushDuesDesc}</div>
                        </div>
                        {renderToggle(pushDues, () => changePushDues(!pushDues), pushDues ? ui.notifOn : ui.notifOff)}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: fs(12.5), fontWeight: 600, color: t.textStrong, marginBottom: 3 }}>{trUI.pushBudgetLabel}</div>
                          <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{trUI.pushBudgetDesc}</div>
                        </div>
                        {renderToggle(pushBudget, () => changePushBudget(!pushBudget), pushBudget ? ui.notifOn : ui.notifOff)}
                      </div>
                    </div>
                  )}

                  {pushOn && (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 12, paddingTop: 12, borderTop: `1px solid ${t.surfaceBorder}` }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: fs(12.5), fontWeight: 600, color: t.textStrong, marginBottom: 3 }}>{trUI.pushHideLabel}</div>
                        <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{trUI.pushHideDesc}</div>
                      </div>
                      {renderToggle(pushHide, () => changePushHide(!pushHide), pushHide ? ui.notifOn : ui.notifOff)}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 12, padding: 14, marginTop: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: fs(13), fontWeight: 600, color: t.textStrong, marginBottom: 4 }}>{ui.notificationsTipLabel}</div>
                  <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{ui.notificationsTipDesc}</div>
                </div>
                <button
                  onClick={() => changeTipEnabled(!tipEnabled)}
                  aria-label={tipEnabled ? ui.notifOn : ui.notifOff}
                  style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 13, border: "none", cursor: "pointer", background: tipEnabled ? t.accent : t.surfaceBorder, position: "relative", transition: "background 0.15s" }}
                >
                  <div style={{ position: "absolute", top: 3, left: tipEnabled ? 23 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
                </button>
              </div>
            </div>
          )}

          {settingsSection === "currency" && account && (
            <>
              <input value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)} placeholder={ui.curSearch} style={{ ...inputStyle(t, fs), marginBottom: 12 }} />
              {(() => {
                const g = currencyGroups(appLanguage);
                const q = normalizeText(currencyFilter);
                const match = (code) => !q || normalizeText(`${currencyDisplayName(code, appLanguage)} ${code} ${CURRENCIES[code].symbol}`).includes(q);
                const blocks = [["curGroupMain", g.main], ["curGroupAll", g.rest]].map(([k, list]) => [k, list.filter(match)]).filter(([, list]) => list.length);
                if (!blocks.length) return <div style={{ fontSize: fs(12.5), color: t.textMuted }}>{ui.curNone}</div>;
                return blocks.map(([k, list]) => (
                  <div key={k} style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: fs(11.5), color: t.textMuted, fontWeight: 600, margin: "0 0 7px" }}>{ui[k]}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {list.map((code) => { const c = CURRENCIES[code]; return (
                  <button key={code} disabled={currencyConverting} onClick={() => changeCurrency(code)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${(account.currency || "EUR") === code ? t.accent : t.surfaceBorder}`, background: t.surfaceRow, cursor: currencyConverting ? "wait" : "pointer", opacity: currencyConverting ? 0.6 : 1 }}>
                    <span style={{ fontSize: fs(12.5), color: (account.currency || "EUR") === code ? t.accent : t.textStrong, textAlign: "left" }}>{currencyDisplayName(code, appLanguage)}</span>
                  </button>
                ); })}
              </div>
                  </div>
                ));
              })()}
              {currencyConverting && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: fs(11.5), color: t.textMuted, marginTop: 10 }}>
                  <RefreshCw size={12} /> {ui.currencyConverting}
                </div>
              )}
              {currencyError && (
                <div style={{ fontSize: fs(12), color: "#FF7A6B", background: "rgba(255,122,107,0.08)", border: "1px solid #4A2A2A", borderRadius: 8, padding: "8px 10px", marginTop: 10 }}>
                  {currencyError}
                </div>
              )}
            </>
          )}

          {settingsSection === "trend" && account && monthlyData.length > 0 && (
            <>
              <div style={{ fontSize: fs(12), color: t.textMuted, margin: "0 0 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {account.name}
                  <button
                    onClick={() => { setYearlyViewYear(currentCalendarYear); setShowYearlyView(true); }}
                    className="icon-btn"
                    aria-label={ui.expandYearly}
                    title={ui.expandYearly}
                    style={{ color: t.textMuted, padding: 2 }}
                  >
                    <Maximize2 size={13} />
                  </button>
                </span>
                {monthlyChange !== null && (
                  <span style={{ color: monthlyChange >= 20 ? "#2ECC71" : monthlyChange >= 0 ? "#F0B429" : "#FF7A6B", fontWeight: 700 }}>
                    {monthlyChange >= 0 ? "+" : ""}{monthlyChange}% {ui.vsLastMonth}
                  </span>
                )}
              </div>
              <div style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 14, padding: "14px 10px 6px", marginBottom: 14, height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData} margin={{ top: 4, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={t.modalBorder} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: t.textMuted, fontSize: 10 }} axisLine={{ stroke: t.modalBorder }} tickLine={false} />
                    <YAxis tick={{ fill: t.textMuted, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: t.surfaceDeep, border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, fontSize: fs(12) }} formatter={(v) => currency(v, account.currency)} />
                    <Line type="monotone" dataKey="net" stroke={t.accent} strokeWidth={2.5} dot={{ r: 3, fill: t.accent }} name={ui.netMonthly} />
                    <Line type="monotone" dataKey="target" stroke={t.accent2} strokeWidth={1.5} strokeDasharray="5 4" dot={false} name={ui.threshold20} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: "flex", gap: 14, fontSize: fs(11), color: t.textMuted }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><div style={{ width: 12, height: 2, background: t.accent }} /> {ui.netMonthly}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><div style={{ width: 12, height: 2, background: t.accent2, opacity: 0.7 }} /> {ui.threshold20}</span>
              </div>
            </>
          )}

          {settingsSection === "categories" && account && (
            <>
              <div ref={tourCategoriesRef} style={{ fontSize: fs(12), color: t.textMuted, margin: "0 0 10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>{account.name}</span>
                {(() => {
                  const total = Math.round(Object.values(catDraft || account.categories).reduce((s, c) => s + (Number(c.pct) || 0), 0));
                  return <span style={{ fontWeight: 700, color: total === 100 ? "#2ECC71" : "#F0B429" }}>{ui.total}: {total}%</span>;
                })()}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
                {Object.entries(catDraft || account.categories).map(([id, c]) => (
                  <div key={id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: c.color, flexShrink: 0 }} />
                    <input
                      value={c.label}
                      onChange={(e) => renameCategoryDraft(id, e.target.value)}
                      style={{ flex: 1, background: t.surface, border: `1px solid ${t.surfaceBorder}`, borderRadius: 6, padding: "6px 8px", color: t.textStrong, fontSize: fs(12.5) }}
                    />
                    <input type="number" min="0" max="100" value={c.pct} onChange={(e) => updateCategoryPctDraft(id, parseFloat(e.target.value) || 0)} style={{ width: 52, background: t.surface, border: `1px solid ${t.surfaceBorder}`, borderRadius: 6, padding: "6px 6px", color: t.textStrong, fontSize: fs(12.5), textAlign: "right" }} />
                    <span style={{ fontSize: fs(11), color: t.textMuted }}>%</span>
                    <button onClick={() => deleteCategoryDraft(id)} className="icon-btn" aria-label="Delete category" style={{ color: t.textMuted }}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <AddCategoryRow accent={t.accent} t={t} onAdd={addCategoryDraft} ui={ui} fs={fs} />
              {catSaveError && (
                <div style={{ fontSize: fs(12), color: "#FF7A6B", background: "rgba(255,122,107,0.08)", border: "1px solid #4A2A2A", borderRadius: 8, padding: "8px 10px", marginTop: 10 }}>
                  {catSaveError}
                </div>
              )}
              <button onClick={saveCategoriesDraft} style={{ width: "100%", padding: "11px 0", borderRadius: 10, border: "none", background: t.accent, color: t.onAccent, fontSize: fs(13), fontWeight: 700, cursor: "pointer", marginTop: 10 }}>
                {ui.saveCategoriesBtn}
              </button>

              <div ref={tourShareRef} style={{ marginTop: 16, padding: 12, background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 12 }}>
                <div style={{ fontSize: fs(13), fontWeight: 700, color: t.textStrong, marginBottom: 4 }}>{ui.cmTitle}</div>
                <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5, marginBottom: 10 }}>{ui.cmDesc}</div>
                {[
                  { key: "copy", label: ui.cmCopyBtn, icon: <Copy size={14} /> },
                  { key: "share", label: ui.cmShareBtn, icon: <Send size={14} /> },
                  { key: "import", label: ui.cmImportBtn, icon: <Download size={14} /> },
                ].map((b) => (
                  <button key={b.key} onClick={() => setModelDlg({ mode: b.key })} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 0", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(12.5), fontWeight: 600, cursor: "pointer", marginBottom: 8 }}>
                    {b.icon} {b.label}
                  </button>
                ))}
              </div>

              {Object.keys(account.learnedTerms || {}).length > 0 && (
                <>
                  <div style={{ fontSize: fs(12), color: t.textMuted, margin: "18px 0 8px" }}>{ui.learnedWords}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                    {Object.entries(account.learnedTerms || {}).map(([word, catId]) => (
                      <span key={word} style={{ display: "flex", alignItems: "center", gap: 6, background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 16, padding: "5px 6px 5px 10px", fontSize: fs(11.5), color: t.textPrimary }}>
                        "{word}" → {account.categories[catId]?.label || "—"}
                        <button onClick={() => forgetLearnedTerm(word)} className="icon-btn" aria-label="Forget" style={{ color: t.textMuted }}>
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </>
              )}

              {Object.keys(account.customTypeWords || {}).length > 0 && (
                <>
                  <div style={{ fontSize: fs(12), color: t.textMuted, margin: "18px 0 8px" }}>{ui.customWords}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                    {Object.entries(account.customTypeWords || {}).map(([word, type]) => (
                      <span key={word} style={{ display: "flex", alignItems: "center", gap: 6, background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 16, padding: "5px 6px 5px 10px", fontSize: fs(11.5), color: t.textPrimary }}>
                        "{word}" → {type === "entrata" ? (T[appLanguage] || T.it).income : (T[appLanguage] || T.it).expense}
                        <button onClick={() => forgetCustomTypeWord(word)} className="icon-btn" aria-label="Forget" style={{ color: t.textMuted }}>
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {settingsSection === "lock" && account && (
            <div ref={tourLockRef}>
            <LockSettings account={account} t={t} fs={fs} ui={ui}
              onSetLock={setAccountLock}
              onRemoveLock={() => removeAccountLock(account.id)}
              onLockNow={() => { setUnlockedId(null); setShowSettings(false); }} />
            </div>
          )}

          {settingsSection === "tutorial" && account && (
            <>
              <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.6, marginBottom: 16 }}>{ui.tutDesc}</div>
              <button
                onClick={() => { setShowSettings(false); startTour(); }}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 0", borderRadius: 10, border: "none", background: t.accent, color: t.onAccent, fontSize: fs(13.5), fontWeight: 700, cursor: "pointer" }}
              >
                <PlayCircle size={16} /> {ui.tutReplay}
              </button>
            </>
          )}

          {settingsSection === "budget" && account && budgetDraft && (() => {
            const d = budgetDraft;
            const setD = (patch) => { setBudgetDraft({ ...d, ...patch }); setBudgetErr(false); setBudgetSaved(false); };
            const daysVal = d.type === "custom" ? Math.max(1, Math.round(Number(d.customN) || 0)) * (d.customUnit === "weeks" ? 7 : 1) : 30;
            const period = normalizePeriod({ type: d.type, startDay: Number(d.startDay), days: daysVal, anchor: d.anchor || todayLocal }, todayLocal);
            const per = periodFor(period, todayLocal);
            const spentMap = spentByCategory(account, per.start, per.end);
            const { errors } = validateItems(account, d.items, todayLocal, period);
            const cur = account.currency;
            let totB = 0, totS = 0;
            const rows = Object.entries(account.categories).map(([id, c]) => {
              const raw = d.items[id] ?? "";
              const n = Number(String(raw).replace(",", "."));
              const b = Number.isFinite(n) && n > 0 && !errors[id] ? n : 0;
              const sp = spentMap[id] || 0;
              if (b > 0) { totB += b; totS += sp; }
              return { id, c, raw, b, sp, cap: capFor(c, sp), err: errors[id] };
            });
            const segBtn = (key, label) => (
              <button key={key} onClick={() => setD({ type: key })} style={{ flex: 1, padding: "9px 4px", borderRadius: 9, border: `1px solid ${d.type === key ? t.accent : t.surfaceBorder}`, background: d.type === key ? `${t.accent}22` : t.surface, color: d.type === key ? t.accent : t.textStrong, fontSize: fs(12), fontWeight: 600, cursor: "pointer" }}>{label}</button>
            );
            const small = { fontSize: fs(11.5), color: t.textMuted };
            const field = { ...inputStyle(t, fs), width: "auto", marginBottom: 0, padding: "7px 9px", fontSize: fs(13) };
            const colW = { name: "1 1 0", input: 80, num: 62 };
            const sign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + currency(Math.abs(v), cur);
            return (
              <>
                <div ref={tourBudgetRef}>
                <div style={{ ...small, lineHeight: 1.5, marginBottom: 12 }}>{ui.bdIntro}</div>
                <div style={{ fontSize: fs(12.5), fontWeight: 700, color: t.textStrong, marginBottom: 6 }}>{ui.bdPeriodTitle}</div>
                <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                  {segBtn("month", ui.bdPeriodMonth)}{segBtn("week", ui.bdPeriodWeek)}{segBtn("custom", ui.bdPeriodCustom)}
                </div>
                {d.type === "month" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                    <span style={small}>{ui.bdMonthStart}</span>
                    <select value={d.startDay} onChange={(e) => setD({ startDay: e.target.value })} style={field}>
                      {Array.from({ length: 28 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}
                    </select>
                  </div>
                )}
                {d.type === "week" && <div style={{ ...small, marginBottom: 8 }}>{ui.bdWeekNote}</div>}
                {d.type === "custom" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={small}>{ui.bdEvery}</span>
                      <input inputMode="numeric" value={d.customN} onChange={(e) => setD({ customN: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} style={{ ...field, width: 64, textAlign: "center" }} />
                      <select value={d.customUnit} onChange={(e) => setD({ customUnit: e.target.value })} style={field}>
                        <option value="days">{ui.bdUnitDays}</option><option value="weeks">{ui.bdUnitWeeks}</option>
                      </select>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={small}>{ui.bdFrom}</span>
                      <input type="date" value={d.anchor} onChange={(e) => setD({ anchor: e.target.value })} style={field} />
                    </div>
                  </div>
                )}
                <div style={{ fontSize: fs(12), color: t.textStrong, marginBottom: 14 }}>{fillTpl(ui.bdCurrent, { from: formatDueDate(per.start, appLanguage), to: formatDueDate(per.end, appLanguage) })}</div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 2px 6px", ...small }}>
                  <span style={{ flex: colW.name }}>{ui.bdColCat}</span>
                  <span style={{ width: colW.input, textAlign: "right" }}>{ui.bdColBudget}</span>
                  <span style={{ width: colW.num, textAlign: "right" }}>{ui.bdColSpent}</span>
                  <span style={{ width: colW.num + 8, textAlign: "right" }}>{ui.bdColDiff}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {rows.map((r) => (
                    <div key={r.id}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div style={{ flex: colW.name, display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                          <div style={{ width: 8, height: 8, borderRadius: "50%", background: r.c.color, flexShrink: 0 }} />
                          <span style={{ fontSize: fs(12.5), color: t.textStrong, wordBreak: "break-word" }}>{r.c.label}</span>
                        </div>
                        <input inputMode="decimal" placeholder="—" value={r.raw} onChange={(e) => setD({ items: { ...d.items, [r.id]: e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10) } })}
                          style={{ ...inputStyle(t, fs), width: colW.input, padding: "7px 8px", marginBottom: 0, textAlign: "right", fontSize: fs(13), border: r.err ? "1px solid #FF7A6B" : `1px solid ${t.surfaceBorder}` }} />
                        <span className="num" style={{ width: colW.num, textAlign: "right", fontSize: fs(12), color: t.textPrimary }}>{r.sp > 0 ? currency(r.sp, cur) : "—"}</span>
                        <span className="num" style={{ width: colW.num + 8, textAlign: "right", fontSize: fs(12), fontWeight: 600, color: r.b > 0 ? (r.b - r.sp >= 0 ? "#2ECC71" : "#FF7A6B") : t.textMuted }}>{r.b > 0 ? sign(Math.round((r.b - r.sp) * 100) / 100) : "—"}</span>
                      </div>
                      <div style={{ fontSize: fs(10.5), marginTop: 2, paddingLeft: 15, color: r.err ? "#FF7A6B" : t.textMuted }}>
                        {r.err === "nofunds" ? ui.bdNoFunds : r.err === "over" ? `${ui.bdOver} · ${fillTpl(ui.bdMax, { n: currency(r.cap, cur) })}` : fillTpl(ui.bdMax, { n: currency(r.cap, cur) })}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, borderTop: `1px solid ${t.surfaceBorder}`, marginTop: 10, paddingTop: 8 }}>
                  <span style={{ flex: colW.name, fontSize: fs(12.5), fontWeight: 700, color: t.textStrong }}>{ui.bdTotal}</span>
                  <span className="num" style={{ width: colW.input, textAlign: "right", fontSize: fs(12.5), fontWeight: 700, color: t.textStrong }}>{currency(totB, cur)}</span>
                  <span className="num" style={{ width: colW.num, textAlign: "right", fontSize: fs(12), color: t.textPrimary }}>{currency(totS, cur)}</span>
                  <span className="num" style={{ width: colW.num + 8, textAlign: "right", fontSize: fs(12), fontWeight: 700, color: totB - totS >= 0 ? "#2ECC71" : "#FF7A6B" }}>{totB > 0 ? sign(Math.round((totB - totS) * 100) / 100) : "—"}</span>
                </div>
                <div style={{ ...small, fontSize: fs(11), lineHeight: 1.5, margin: "12px 0" }}>{fillTpl(ui.bdMaxHint, { p: Math.round(BUDGET_MAX_SHARE * 100) })}</div>
                {budgetErr && <div style={{ fontSize: fs(12), color: "#FF7A6B", background: "rgba(255,122,107,0.08)", border: "1px solid #4A2A2A", borderRadius: 8, padding: "8px 10px", marginBottom: 10 }}>{ui.bdSaveErr}</div>}
                <button
                  onClick={() => {
                    if (Object.keys(errors).length) { setBudgetErr(true); return; }
                    const { clean } = validateItems(account, d.items, todayLocal, period);
                    const budget = Object.keys(clean).length ? buildBudget(account, period, clean, todayLocal) : null;
                    persistAccounts({ ...accounts, [account.id]: { ...account, budget } }, activeId);
                    setBudgetSaved(true);
                  }}
                  style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: t.accent, color: t.onAccent, fontSize: fs(13.5), fontWeight: 700, cursor: "pointer" }}
                >
                  {budgetSaved ? ui.bdSaved : ui.bdSave}
                </button>
              </>
            );
          })()}

          {settingsSection === "recurring" && account && (
            <>
              <div style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 12 }}>{ui.recurringTitle}</div>
              {(account.recurring || []).length === 0 && (
                <div style={{ fontSize: fs(12), color: t.textMuted, marginBottom: 10 }}>{ui.recurringEmpty}</div>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
                {(account.recurring || []).map((r) => {
                  const isSpesa = r.transactionType === "spesa";
                  const freqLabel = r.frequency === "weekly" ? ui.weekly : r.frequency === "yearly" ? ui.yearly : ui.monthly;
                  return (
                    <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 10, padding: "10px 12px" }}>
                      {isSpesa ? <TrendingDown size={15} color="#FF7A6B" style={{ flexShrink: 0 }} /> : <TrendingUp size={15} color="#2ECC71" style={{ flexShrink: 0 }} />}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: fs(13), fontWeight: 600 }}>{r.label}{r.kind ? ` · ${RECURRING_KINDS[r.kind]}` : ""}</div>
                        <div style={{ fontSize: fs(11), color: t.textMuted }}>
                          {freqLabel} · {r.category === "TUTTE" ? ui.allCategoriesSplit : account.categories[r.category]?.label || r.category}
                          {r.lastAppliedDate ? ` · ${ui.lastRun}: ${r.lastAppliedDate}` : ` · ${ui.notActiveYet}`}
                        </div>
                      </div>
                      <span className="num" style={{ fontSize: fs(13), fontWeight: 700, color: isSpesa ? "#FF7A6B" : "#2ECC71" }}>{isSpesa ? "−" : "+"}{currency(r.amount, account.currency)}</span>
                      <button onClick={() => deleteRecurring(r.id)} className="icon-btn" aria-label="Delete recurring entry" style={{ color: t.textMuted }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <RecurringForm accent={t.accent} t={t} categories={account.categories} onAdd={addRecurring} ui={ui} fs={fs} />
            </>
          )}

          {settingsSection === "dues" && account && (() => {
            const list = [...(account.dues || [])].sort((a, b) => a.date.localeCompare(b.date));
            const editing = editingDueId ? list.find((d) => d.id === editingDueId) : null;
            return (
              <>
                <div ref={tourDuesRef} style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 12, lineHeight: 1.5 }}>{trUI.duesIntro}</div>
                {list.length === 0 && <div style={{ fontSize: fs(12), color: t.textMuted, marginBottom: 10, lineHeight: 1.5 }}>{trUI.duesEmpty}</div>}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
                  {list.map((d) => {
                    const days = daysBetweenISO(todayLocal, d.date);
                    const rate = dueRate(d);
                    const isSpesa = d.type !== "entrata";
                    const repLabel = d.repeat === "weekly" ? trUI.duesWeekly : d.repeat === "monthly" ? trUI.duesMonthly : d.repeat === "yearly" ? trUI.duesYearly : "";
                    const catLabel = d.category === "TUTTE" ? ui.allCategoriesSplit : d.category && account.categories[d.category] ? account.categories[d.category].label : "";
                    return (
                      <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 8, background: t.surfaceRow, border: `1px solid ${editingDueId === d.id ? t.accent : t.modalBorder}`, borderRadius: 10, padding: "10px 12px" }}>
                        {isSpesa ? <TrendingDown size={15} color="#FF7A6B" style={{ flexShrink: 0 }} /> : <TrendingUp size={15} color="#2ECC71" style={{ flexShrink: 0 }} />}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: fs(13), fontWeight: 600 }}>{d.label}</div>
                          <div style={{ fontSize: fs(11), color: days < 0 ? "#FF7A6B" : t.textMuted, lineHeight: 1.45 }}>
                            {formatDueDate(d.date, appLanguage, { year: true })} · {dueWhenText(days, trUI)}
                            {repLabel && !rate ? ` · ${repLabel}` : ""}
                            {catLabel ? ` · ${catLabel}` : ""}
                            {rate ? ` · ${trUI.duesRateInfo(rate.k, rate.total, rate.left, currency(rate.leftAmount, account.currency))}` : ""}
                          </div>
                        </div>
                        <span className="num" style={{ fontSize: fs(13), fontWeight: 700, color: isSpesa ? "#FF7A6B" : "#2ECC71" }}>{isSpesa ? "−" : "+"}{currency(d.amount, account.currency)}</span>
                        <button onClick={() => setEditingDueId(d.id)} className="icon-btn" aria-label="Edit due date" style={{ color: t.textMuted }}><Pencil size={13} /></button>
                        <button onClick={() => deleteDue(d.id)} className="icon-btn" aria-label="Delete due date" style={{ color: t.textMuted }}><Trash2 size={13} /></button>
                      </div>
                    );
                  })}
                </div>
                <DueForm key={editing ? editing.id : "new"} accent={t.accent} t={t} categories={account.categories} initial={editing} onSave={saveDue} onCancel={() => setEditingDueId(null)} tr={trUI} ui={ui} fs={fs} />
              </>
            );
          })()}

          {settingsSection === "legal" && (() => {
            const legal = LEGAL_TEXT[pickLang(LEGAL_LANGS, appLanguage)] || LEGAL_TEXT.it;
            const sections = settingsLegalTab === "privacy" ? legal.privacy : legal.terms;
            const sectionTitle = settingsLegalTab === "privacy" ? legal.privacyTitle : legal.termsTitle;
            return (
              <>
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <button onClick={() => setSettingsLegalTab("privacy")} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: `1.5px solid ${settingsLegalTab === "privacy" ? t.accent : t.surfaceBorder}`, background: settingsLegalTab === "privacy" ? t.surfaceRow : "transparent", color: settingsLegalTab === "privacy" ? t.accent : t.textMuted, fontSize: fs(12.5), fontWeight: 700, cursor: "pointer" }}>
                    {ui.legalTabPrivacy}
                  </button>
                  <button onClick={() => setSettingsLegalTab("terms")} style={{ flex: 1, padding: "9px 0", borderRadius: 9, border: `1.5px solid ${settingsLegalTab === "terms" ? t.accent : t.surfaceBorder}`, background: settingsLegalTab === "terms" ? t.surfaceRow : "transparent", color: settingsLegalTab === "terms" ? t.accent : t.textMuted, fontSize: fs(12.5), fontWeight: 700, cursor: "pointer" }}>
                    {ui.legalTabTerms}
                  </button>
                </div>
                <h2 className="display" style={{ fontSize: fs(15), fontWeight: 700, margin: "0 0 4px", color: t.textStrong }}>{sectionTitle}</h2>
                <div style={{ fontSize: fs(10.5), color: t.textMuted, marginBottom: legal.note ? 4 : 12 }}>{legal.updated}</div>
                {legal.note && <div style={{ fontSize: fs(10.5), color: "#F0B429", marginBottom: 12, fontStyle: "italic" }}>{legal.note}</div>}
                {sections.map((s, i) => (
                  <div key={i} style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: fs(12.5), fontWeight: 700, color: t.textStrong, marginBottom: 5 }}>{s.h}</div>
                    {s.p.map((para, j) => (
                      <div key={j} style={{ fontSize: fs(11.5), color: t.textPrimary, lineHeight: 1.6, marginBottom: 6 }}>{para}</div>
                    ))}
                  </div>
                ))}
              </>
            );
          })()}
        </Modal>
      )}

      {payDueTarget && account && (() => {
        const d = (account.dues || []).find((x) => x.id === payDueTarget);
        if (!d) return null;
        const btn = { padding: "11px 12px", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surfaceRow, color: t.textStrong, cursor: "pointer", fontSize: fs(13), fontWeight: 600, textAlign: "left" };
        return (
          <Modal onClose={() => setPayDueTarget(null)} title={trUI.duesPickCategory} t={t} fs={fs}>
            <div style={{ fontSize: fs(12.5), color: t.textMuted, marginBottom: 12 }}>{d.label} · {currency(d.amount, account.currency)}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {Object.entries(account.categories).map(([id, c]) => (
                <button key={id} onClick={() => payDueNow(d.id, id)} style={btn}>{c.label}</button>
              ))}
              <button onClick={() => payDueNow(d.id, "TUTTE")} style={btn}>{ui.allCategoriesSplit}</button>
            </div>
          </Modal>
        );
      })()}

      {showUndoConfirm && account && undoCheck(accounts, activeId) === "ok" && (() => {
        const last = account.transactions[0];
        return (
          <Modal onClose={() => setShowUndoConfirm(false)} title={trUI.undoTitle} t={t} fs={fs}>
            <div style={{ fontSize: fs(13), color: t.textMuted, marginBottom: 16, lineHeight: 1.5 }}>
              {trUI.undoAsk(last.type === "spesa" ? trUI.expense : trUI.income, last.amount, last.category, last.currency || account.currency)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button
                onClick={() => setShowUndoConfirm(false)}
                style={{ padding: "12px 10px", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surfaceRow, color: t.textStrong, cursor: "pointer", fontSize: fs(13), fontWeight: 600 }}
              >
                {trUI.cancel}
              </button>
              <button
                onClick={() => { undoLast(); setShowUndoConfirm(false); }}
                style={{ padding: "12px 10px", borderRadius: 10, border: "none", background: t.accent, color: "#fff", cursor: "pointer", fontSize: fs(13), fontWeight: 700 }}
              >
                {trUI.confirm}
              </button>
            </div>
          </Modal>
        );
      })()}

      {showExportChoice && account && (
        <Modal onClose={() => setShowExportChoice(false)} title={ui.exportHistory} t={t} fs={fs}>
          <div style={{ fontSize: fs(12.5), color: t.textMuted, marginBottom: 14 }}>{ui.exportChooseFormat}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button
              onClick={() => { exportHistoryCSV(); setShowExportChoice(false); }}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "18px 10px", borderRadius: 12, border: `1.5px solid ${t.surfaceBorder}`, background: t.surfaceRow, cursor: "pointer", color: t.textStrong }}
            >
              <Table size={22} color={t.accent} />
              <span style={{ fontSize: fs(13), fontWeight: 600 }}>CSV</span>
            </button>
            <button
              onClick={() => { exportHistoryPDF(); setShowExportChoice(false); }}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "18px 10px", borderRadius: 12, border: `1.5px solid ${t.surfaceBorder}`, background: t.surfaceRow, cursor: "pointer", color: t.textStrong }}
            >
              <FileText size={22} color={t.accent} />
              <span style={{ fontSize: fs(13), fontWeight: 600 }}>PDF</span>
            </button>
          </div>
        </Modal>
      )}

      {showYearlyView && account && (
        <Modal
          onClose={() => setShowYearlyView(false)}
          t={t}
          fs={fs}
          title={
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button
                onClick={() => setYearlyViewYear((y) => Math.max(yearlyMinYear, y - 1))}
                disabled={yearlyViewYear <= yearlyMinYear}
                className="icon-btn"
                aria-label="Previous year"
                style={{ color: yearlyViewYear <= yearlyMinYear ? t.surfaceBorder : t.textStrong }}
              >
                <ChevronLeft size={20} />
              </button>
              <span className="num" style={{ minWidth: 52, textAlign: "center" }}>{yearlyViewYear}</span>
              <button
                onClick={() => setYearlyViewYear((y) => Math.min(currentCalendarYear, y + 1))}
                disabled={yearlyViewYear >= currentCalendarYear}
                className="icon-btn"
                aria-label="Next year"
                style={{ color: yearlyViewYear >= currentCalendarYear ? t.surfaceBorder : t.textStrong }}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          }
        >
          <div style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 14, padding: "14px 10px 6px", height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={yearlyRows} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid stroke={t.modalBorder} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: t.textMuted, fontSize: 10 }} axisLine={{ stroke: t.modalBorder }} tickLine={false} />
                <YAxis tick={{ fill: t.textMuted, fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: t.surfaceDeep, border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, fontSize: fs(12) }} formatter={(v) => (v === null ? "—" : currency(v, account.currency))} />
                <Line type="monotone" dataKey="value" stroke={t.accent} strokeWidth={2.5} dot={renderYearDot} connectNulls={false} name={ui.netMonthly} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 12, fontSize: fs(11), color: t.textMuted }}>
            <div style={{ width: 9, height: 9, borderRadius: "50%", background: "#2ECC71", flexShrink: 0 }} />
            {ui.growthDotLegend}
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ onClose, onBack, title, children, t, fs = (px) => px }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(8,10,20,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: t.modalBg, width: "100%", maxWidth: 480, borderRadius: "18px 18px 0 0", padding: "18px 18px 26px", maxHeight: "85vh", overflowY: "auto", border: `1px solid ${t.modalBorder}`, borderBottom: "none" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {onBack && (
              <button onClick={onBack} className="icon-btn" aria-label="Back" style={{ color: t.textMuted, marginLeft: -6 }}>
                <ChevronLeft size={20} />
              </button>
            )}
            <h2 className="display" style={{ fontSize: fs(17), fontWeight: 700, margin: 0, color: t.textStrong }}>{title}</h2>
          </div>
          <button onClick={onClose} className="icon-btn" style={{ color: t.textMuted }}><X size={19} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function NewAccountForm({ accent, t, onCreate, ui, lang = "it", fs = (px) => px }) {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [currencyCode, setCurrencyCode] = useState("EUR");
  return (
    <div>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.accountName}</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={ui.accountNamePh} style={inputStyle(t, fs)} />
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.currencyLabel}</label>
      <select value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} style={selectStyle(t, fs)}>
        {(() => {
          const g = currencyGroups(lang);
          return [["curGroupMain", g.main], ["curGroupAll", g.rest]].map(([k, list]) => (
            <optgroup key={k} label={ui[k]}>{list.map((code) => <option key={code} value={code}>{currencyDisplayName(code, lang)}</option>)}</optgroup>
          ));
        })()}
      </select>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.initialBalance} ({CURRENCIES[currencyCode].symbol})</label>
      <input inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0,00" style={{ ...inputStyle(t, fs), fontFamily: "'JetBrains Mono', monospace" }} />
      <button onClick={() => onCreate(name.trim() || "Conto", parseFloat(balance.replace(",", ".")) || 0, currencyCode)} style={{ width: "100%", background: accent, color: t.onAccent, border: "none", borderRadius: 10, padding: "13px 0", fontWeight: 700, fontSize: fs(14), cursor: "pointer" }}>
        {ui.createAccountBtn}
      </button>
    </div>
  );
}

function TransferForm({ accounts, lockedIds = [], fromDefault, accent, t, onSubmit, ui, fs = (px) => px }) {
  const ids = Object.keys(accounts);
  const [from, setFrom] = useState(fromDefault);
  const [to, setTo] = useState(ids.find((i) => i !== fromDefault) || "");
  const [amount, setAmount] = useState("");
  const fromCur = CURRENCIES[accounts[from]?.currency || "EUR"].symbol;
  return (
    <div>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.from}</label>
      <select value={from} onChange={(e) => setFrom(e.target.value)} style={selectStyle(t, fs)}>
        {ids.filter((id) => !lockedIds.includes(id)).map((id) => <option key={id} value={id}>{accounts[id].name}</option>)}
      </select>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.to}</label>
      <select value={to} onChange={(e) => setTo(e.target.value)} style={selectStyle(t, fs)}>
        {ids.map((id) => <option key={id} value={id}>{lockedIds.includes(id) ? "🔒 " : ""}{accounts[id].name}</option>)}
      </select>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.amount} ({fromCur})</label>
      <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" style={{ ...inputStyle(t, fs), fontFamily: "'JetBrains Mono', monospace" }} />
      <button onClick={() => onSubmit(from, to, parseFloat(amount.replace(",", ".")) || 0)} style={{ width: "100%", background: accent, color: t.onAccent, border: "none", borderRadius: 10, padding: "13px 0", fontWeight: 700, fontSize: fs(14), cursor: "pointer" }}>
        {ui.transferBtn}
      </button>
    </div>
  );
}

function TxForm({ account, accent, t, onSubmit, ui, fs = (px) => px }) {
  const [type, setType] = useState("spesa");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(Object.keys(account.categories)[0]);
  const [note, setNote] = useState("");
  const sym = CURRENCIES[account.currency || "EUR"].symbol;
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {["spesa", "entrata"].map((tt) => (
          <button key={tt} onClick={() => setType(tt)} style={{ flex: 1, padding: "10px 0", borderRadius: 8, border: `1.5px solid ${type === tt ? accent : t.surfaceBorder}`, background: type === tt ? `${accent}22` : "transparent", color: type === tt ? accent : t.textMuted, fontWeight: 600, fontSize: fs(13.5), cursor: "pointer" }}>
            {tt === "spesa" ? ui.expenseType : ui.incomeType}
          </button>
        ))}
      </div>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.amount} ({sym})</label>
      <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" style={{ ...inputStyle(t, fs), fontFamily: "'JetBrains Mono', monospace" }} />
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.category}</label>
      <select value={category} onChange={(e) => setCategory(e.target.value)} style={selectStyle(t, fs)}>
        {Object.entries(account.categories).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
      </select>
      <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.note}</label>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={ui.notePh} style={{ ...inputStyle(t, fs), marginBottom: 18 }} />
      <button onClick={() => onSubmit({ transactionType: type, amount: parseFloat(amount.replace(",", ".")) || 0, category, note })} style={{ width: "100%", background: accent, color: t.onAccent, border: "none", borderRadius: 10, padding: "13px 0", fontWeight: 700, fontSize: fs(14), cursor: "pointer" }}>
        {ui.save}
      </button>
    </div>
  );
}

const inputStyle = (t, fs = (px) => px) => ({ width: "100%", padding: "11px 13px", borderRadius: 9, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(14), marginBottom: 14 });
const selectStyle = (t, fs = (px) => px) => ({ ...inputStyle(t, fs) });

function RecurringForm({ accent, t, categories, onAdd, ui, fs = (px) => px }) {
  const [transactionType, setTransactionType] = useState("entrata");
  const [kind, setKind] = useState("abbonamento");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState("monthly");
  const [category, setCategory] = useState("TUTTE");
  const [startDate, setStartDate] = useState(localTodayISO());

  const submit = () => {
    const amt = parseFloat(amount.replace(",", "."));
    if (!label.trim() || !amt || amt <= 0) return;
    onAdd({ transactionType, kind: transactionType === "spesa" ? kind : null, label: label.trim(), amount: amt, frequency, category, startDate });
    setLabel(""); setAmount("");
  };

  return (
    <div style={{ background: t.surfaceRow, border: `1.5px dashed ${t.surfaceAltBorder}`, borderRadius: 10, padding: 12, marginBottom: 8 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        {["entrata", "spesa"].map((tt) => (
          <button key={tt} onClick={() => setTransactionType(tt)} style={{ flex: 1, padding: "8px 0", borderRadius: 7, border: `1.5px solid ${transactionType === tt ? accent : t.surfaceBorder}`, background: transactionType === tt ? `${accent}22` : "transparent", color: transactionType === tt ? accent : t.textMuted, fontWeight: 600, fontSize: fs(12), cursor: "pointer" }}>
            {tt === "spesa" ? ui.expenseType : ui.incomeType}
          </button>
        ))}
      </div>
      {transactionType === "spesa" && (
        <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ ...selectStyle(t, fs), marginBottom: 8, fontSize: fs(12.5), padding: "9px 10px" }}>
          <option value="abbonamento">{ui.kindSub}</option>
          <option value="biglietto">{ui.kindTicket}</option>
          <option value="altro">{ui.kindOther}</option>
        </select>
      )}
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={transactionType === "spesa" ? ui.recurringNamePh : ui.recurringNamePhIncome} style={{ ...inputStyle(t, fs), marginBottom: 8, fontSize: fs(12.5), padding: "9px 10px" }} />
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={ui.amountPh} style={{ ...inputStyle(t, fs), marginBottom: 0, fontSize: fs(12.5), padding: "9px 10px", fontFamily: "'JetBrains Mono', monospace" }} />
        <select value={frequency} onChange={(e) => setFrequency(e.target.value)} style={{ ...selectStyle(t, fs), marginBottom: 0, fontSize: fs(12.5), padding: "9px 10px", width: 120 }}>
          <option value="weekly">{ui.freqWeekly}</option>
          <option value="monthly">{ui.freqMonthly}</option>
          <option value="yearly">{ui.freqYearly}</option>
        </select>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ ...selectStyle(t, fs), marginBottom: 0, fontSize: fs(12.5), padding: "9px 10px" }}>
          <option value="TUTTE">{ui.allCategoriesSplit}</option>
          {Object.entries(categories).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ ...inputStyle(t, fs), marginBottom: 0, fontSize: fs(12.5), padding: "9px 10px", width: 140 }} />
      </div>
      <button onClick={submit} style={{ width: "100%", background: accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "9px 0", fontWeight: 700, fontSize: fs(12.5), cursor: "pointer" }}>
        {ui.addRecurringBtn}
      </button>
    </div>
  );
}

function DueForm({ accent, t, categories, onSave, onCancel, initial, tr, ui, fs = (px) => px }) {
  const [type, setType] = useState(initial ? initial.type : "spesa");
  const [label, setLabel] = useState(initial ? initial.label : "");
  const [amount, setAmount] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [category, setCategory] = useState(initial ? initial.category : "");
  const [date, setDate] = useState(initial ? initial.date : localTodayISO());
  const [repeat, setRepeat] = useState(initial ? initial.repeat : "none");
  const [instTotal, setInstTotal] = useState(initial && initial.installments ? String(initial.installments.total) : "");
  const [instPaid, setInstPaid] = useState(initial && initial.installments ? String(initial.installments.paid) : "");
  const [err, setErr] = useState(false);

  const submit = () => {
    const amt = parseFloat(String(amount).replace(",", "."));
    const total = instTotal ? parseInt(instTotal, 10) : 0;
    const paid = instPaid ? parseInt(instPaid, 10) : 0;
    const p = /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? isoParts(date) : null;
    const okInst = !instTotal || (total >= 1 && paid >= 0 && paid < total);
    if (!label.trim() || !(amt > 0) || !p || !isValidYMD(p.y, p.m, p.d) || !okInst) { setErr(true); return; }
    setErr(false);
    const saved = onSave({ type, label: label.trim(), amount: amt, category, date, repeat, installments: total ? { total, paid } : null }, initial ? initial.id : null);
    if (saved && !initial) { setLabel(""); setAmount(""); setInstTotal(""); setInstPaid(""); setRepeat("none"); }
  };
  const small = { fontSize: fs(12.5), padding: "9px 10px" };

  return (
    <div style={{ background: t.surfaceRow, border: `1.5px dashed ${t.surfaceAltBorder}`, borderRadius: 10, padding: 12, marginBottom: 8 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        {["spesa", "entrata"].map((tt) => (
          <button key={tt} onClick={() => setType(tt)} style={{ flex: 1, padding: "8px 0", borderRadius: 7, border: `1.5px solid ${type === tt ? accent : t.surfaceBorder}`, background: type === tt ? `${accent}22` : "transparent", color: type === tt ? accent : t.textMuted, fontWeight: 600, fontSize: fs(12), cursor: "pointer" }}>
            {tt === "spesa" ? ui.expenseType : ui.incomeType}
          </button>
        ))}
      </div>
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={tr.duesNamePh} style={{ ...inputStyle(t, fs), marginBottom: 8, ...small }} />
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={ui.amountPh} style={{ ...inputStyle(t, fs), marginBottom: 0, ...small, fontFamily: "'JetBrains Mono', monospace" }} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label={tr.duesDateLabel} style={{ ...inputStyle(t, fs), marginBottom: 0, ...small, width: 150 }} />
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ ...selectStyle(t, fs), marginBottom: 0, ...small }}>
          <option value="">{tr.duesCategoryAsk}</option>
          <option value="TUTTE">{ui.allCategoriesSplit}</option>
          {Object.entries(categories).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
        </select>
        <select value={repeat} onChange={(e) => setRepeat(e.target.value)} style={{ ...selectStyle(t, fs), marginBottom: 0, ...small, width: 140 }}>
          <option value="none">{tr.duesRepeatNone}</option>
          <option value="weekly">{tr.duesWeekly}</option>
          <option value="monthly">{tr.duesMonthly}</option>
          <option value="yearly">{tr.duesYearly}</option>
        </select>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 4 }}>
        <input inputMode="numeric" value={instTotal} onChange={(e) => setInstTotal(e.target.value.replace(/\D/g, ""))} placeholder={tr.duesInstTotalPh} style={{ ...inputStyle(t, fs), marginBottom: 0, ...small }} />
        <input inputMode="numeric" value={instPaid} onChange={(e) => setInstPaid(e.target.value.replace(/\D/g, ""))} placeholder={tr.duesInstPaidPh} style={{ ...inputStyle(t, fs), marginBottom: 0, ...small }} />
      </div>
      <div style={{ fontSize: fs(11), color: t.textMuted, lineHeight: 1.45, marginBottom: 10 }}>{tr.duesInstHint}</div>
      {err && <div style={{ fontSize: fs(11.5), color: "#FF7A6B", marginBottom: 8 }}>{tr.duesFormError}</div>}
      <div style={{ display: "flex", gap: 8 }}>
        {initial && (
          <button onClick={onCancel} style={{ flex: 1, background: "transparent", color: t.textMuted, border: `1px solid ${t.surfaceBorder}`, borderRadius: 8, padding: "9px 0", fontWeight: 600, fontSize: fs(12.5), cursor: "pointer" }}>
            {tr.duesCancelBtn}
          </button>
        )}
        <button onClick={submit} style={{ flex: 2, background: accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "9px 0", fontWeight: 700, fontSize: fs(12.5), cursor: "pointer" }}>
          {initial ? tr.duesSaveBtn : tr.duesAddBtn}
        </button>
      </div>
    </div>
  );
}

// Scheda Budget della home: mostra tutte le categorie con un budget. Con più di 4 righe la lista scorre
// e compaiono le freccette su/giù (come in chat).
const BUDGET_CARD_ROWS = 4;
function BudgetCard({ info, currency: cur, t, fs = (px) => px, title, upLabel, downLabel, periodText, onOpen }) {
  const listRef = useRef(null);
  const [edge, setEdge] = useState({ atTop: true, atBottom: true });
  const list = info.rows.filter((r) => r.budget !== null).sort((a, b) => b.ratio - a.ratio);
  const scrollable = list.length > BUDGET_CARD_ROWS;
  const ROW_H = 41;
  const measure = () => {
    const el = listRef.current;
    if (!el) return;
    setEdge({ atTop: el.scrollTop <= 2, atBottom: el.scrollTop + el.clientHeight >= el.scrollHeight - 2 });
  };
  useEffect(() => { measure(); }, [list.length]); // eslint-disable-line
  const go = (dir) => {
    const el = listRef.current;
    if (el) el.scrollBy({ top: dir * ROW_H * 3, behavior: "smooth" });
  };
  const arrow = (dir, Icon, label, disabled) => (
    <button aria-label={label} disabled={disabled} onClick={(e) => { e.stopPropagation(); go(dir); }}
      style={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: `${t.surface}E6`, border: `1px solid ${t.surfaceBorder}`, color: t.textMuted, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.3 : 1, padding: 0, flexShrink: 0 }}>
      <Icon size={17} />
    </button>
  );
  return (
    <div onClick={onOpen} style={{ background: t.surfaceRow, border: `1px solid ${t.modalBorder}`, borderRadius: 14, padding: "10px 12px 4px", marginTop: 14, marginBottom: 14, cursor: "pointer" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, gap: 8 }}>
        <span style={{ fontSize: fs(12), color: t.textMuted, display: "flex", alignItems: "center", gap: 6 }}><Target size={13} /> {title}</span>
        <span style={{ fontSize: fs(11), color: t.textMuted }}>{periodText}</span>
      </div>
      <div style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
        <div ref={listRef} onScroll={measure} style={{ flex: 1, minWidth: 0, maxHeight: scrollable ? ROW_H * BUDGET_CARD_ROWS : undefined, overflowY: scrollable ? "auto" : "visible", scrollbarWidth: "none", msOverflowStyle: "none" }}>
          {list.map((r) => {
            const col = r.ratio >= 100 ? "#FF7A6B" : r.ratio >= 75 ? "#F0B429" : "#2ECC71";
            return (
              <div key={r.id} style={{ height: ROW_H - 8, marginBottom: 8, boxSizing: "content-box" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: fs(12), color: t.textStrong }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span>
                  <span className="num" style={{ color: t.textMuted, flexShrink: 0 }}>{currency(r.spent, cur)} / {currency(r.budget, cur)}</span>
                </div>
                <div style={{ height: 5, borderRadius: 3, background: t.surfaceBorder, marginTop: 4, overflow: "hidden" }}>
                  <div style={{ width: `${Math.min(100, r.ratio)}%`, height: "100%", background: col, borderRadius: 3 }} />
                </div>
              </div>
            );
          })}
        </div>
        {scrollable && (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", paddingBottom: 8 }}>
            {arrow(-1, ChevronUp, upLabel, edge.atTop)}
            {arrow(1, ChevronDown, downLabel, edge.atBottom)}
          </div>
        )}
      </div>
    </div>
  );
}

function ModelDialog({ init, accounts, activeId, ui, t, fs = (px) => px, onApply, onClose }) {
  const [mode, setMode] = useState(init.mode); // copy | share | import | confirm
  const [prevMode, setPrevMode] = useState(init.mode);
  const [code, setCode] = useState(init.code || "");
  const [bad, setBad] = useState(false);
  const [pending, setPending] = useState(null); // { items }
  const [destId, setDestId] = useState(activeId);
  const [copied, setCopied] = useState("");
  const active = accounts[activeId];
  const dest = accounts[destId] || active;
  const others = Object.values(accounts).filter((a) => a.id !== activeId);
  const myCode = useMemo(() => (active ? encodeModel(active.categories) : ""), [active]);
  const link = `${window.location.origin}${window.location.pathname}?${MODEL_PARAM}=${myCode}`;
  const plan = useMemo(() => (pending && dest ? planApply(dest, pending.items) : null), [pending, dest]);
  const fill = (str, vars) => Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, v), str);

  const goConfirm = (items, from) => { setPending({ items }); setPrevMode(from); setMode("confirm"); };
  const tryImport = (text) => {
    const r = decodeModel(text);
    if (!r.ok) { setBad(true); return; }
    setBad(false);
    goConfirm(r.items, "import");
  };
  useEffect(() => { if (init.code) tryImport(init.code); }, []); // eslint-disable-line

  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); }
    catch { setCopied("fail"); }
    setTimeout(() => setCopied(""), 2500);
  };
  const share = async () => {
    try { await navigator.share({ title: "Finbar", text: ui.cmShareMsg, url: link }); } catch {}
  };

  const preview = (items) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "10px 0 12px" }}>
      {items.map((c, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: fs(12.5), color: t.textPrimary }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: c.color, flexShrink: 0 }} />
          <span style={{ flex: 1, wordBreak: "break-word" }}>{c.label}</span>
          <span className="num" style={{ color: t.textMuted }}>{c.pct}%</span>
        </div>
      ))}
    </div>
  );
  const secBtn = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 0", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(12.5), fontWeight: 600, cursor: "pointer", marginBottom: 8 };
  const mainBtn = { width: "100%", padding: "11px 0", borderRadius: 10, border: "none", background: t.accent, color: t.onAccent, fontSize: fs(13), fontWeight: 700, cursor: "pointer", marginBottom: 8 };
  const warn = (txt, k) => (
    <div key={k} style={{ fontSize: fs(12), color: "#F0B429", background: "rgba(240,180,41,0.08)", border: "1px solid #4A3F1E", borderRadius: 8, padding: "8px 10px", marginBottom: 8, lineHeight: 1.5 }}>{txt}</div>
  );
  const title = mode === "copy" ? ui.cmCopyTitle : mode === "share" ? ui.cmShareTitle : mode === "import" ? ui.cmImportTitle : ui.cmConfirmTitle;

  return (
    <Modal onClose={onClose} onBack={mode === "confirm" && prevMode !== mode ? () => setMode(prevMode) : undefined} title={title} t={t} fs={fs}>
      {mode === "copy" && (
        others.length === 0 ? (
          <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.5 }}>{ui.cmNoOther}</div>
        ) : (
          <>
            <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.5, marginBottom: 12 }}>{fill(ui.cmCopyPick, { name: active.name })}</div>
            {others.map((a) => (
              <button key={a.id} onClick={() => goConfirm(itemsFromAccount(a), "copy")} style={{ ...secBtn, justifyContent: "space-between", padding: "11px 14px" }}>
                <span style={{ textAlign: "left", wordBreak: "break-word" }}>{a.name}</span>
                <span style={{ fontSize: fs(11.5), color: t.textMuted, fontWeight: 500 }}>{fill(ui.cmCount, { n: Object.keys(a.categories || {}).length })}</span>
              </button>
            ))}
          </>
        )
      )}

      {mode === "share" && (
        <>
          <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.5 }}>{fill(ui.cmShareDesc, { name: active.name })}</div>
          {preview(itemsFromAccount(active))}
          <textarea readOnly value={link} rows={4} onFocus={(e) => e.target.select()} style={{ ...inputStyle(t, fs), fontFamily: "'JetBrains Mono', monospace", fontSize: fs(10.5), resize: "none", marginBottom: 10 }} />
          {typeof navigator !== "undefined" && navigator.share && (
            <button onClick={share} style={mainBtn}>{ui.cmShareSystem}</button>
          )}
          <button onClick={() => copy(link, "link")} style={secBtn}><Copy size={14} /> {copied === "link" ? ui.cmCopied : ui.cmCopyLink}</button>
          <button onClick={() => copy(myCode, "code")} style={secBtn}><Copy size={14} /> {copied === "code" ? ui.cmCopied : ui.cmCopyCode}</button>
          {copied === "fail" && <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.5 }}>{ui.cmCopyFail}</div>}
        </>
      )}

      {mode === "import" && (
        <>
          <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.5, marginBottom: 10 }}>{ui.cmImportDesc}</div>
          <textarea value={code} onChange={(e) => { setCode(e.target.value); setBad(false); }} placeholder={ui.cmImportPh} rows={4} style={{ ...inputStyle(t, fs), fontFamily: "'JetBrains Mono', monospace", fontSize: fs(11), resize: "none", marginBottom: 10 }} />
          {bad && <div style={{ fontSize: fs(12), color: "#FF7A6B", background: "rgba(255,122,107,0.08)", border: "1px solid #4A2A2A", borderRadius: 8, padding: "8px 10px", marginBottom: 10 }}>{ui.cmBad}</div>}
          <button onClick={() => tryImport(code)} disabled={!code.trim()} style={{ ...mainBtn, opacity: code.trim() ? 1 : 0.5 }}>{ui.cmContinue}</button>
        </>
      )}

      {mode === "confirm" && pending && plan && dest && (
        <>
          {prevMode === "import" && Object.keys(accounts).length > 1 ? (
            <>
              <label style={{ display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 }}>{ui.cmConfirmTo}</label>
              <select value={dest.id} onChange={(e) => setDestId(e.target.value)} style={selectStyle(t, fs)}>
                {Object.values(accounts).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </>
          ) : (
            <div style={{ fontSize: fs(12.5), color: t.textMuted }}>{ui.cmConfirmTo}: <span style={{ color: t.textStrong, fontWeight: 600 }}>{dest.name}</span></div>
          )}
          {preview(plan.list)}
          {warn(ui.cmWarnReplace, "r")}
          {plan.learnedCount > 0 && warn(fill(ui.cmWarnLearned, { n: plan.learnedCount }), "l")}
          {plan.recurringLost > 0 && warn(fill(ui.cmWarnRecurring, { n: plan.recurringLost }), "rc")}
          {plan.duesLost > 0 && warn(fill(ui.cmWarnDues, { n: plan.duesLost }), "d")}
          {plan.undoLost > 0 && warn(ui.cmWarnUndo, "u")}
          <button onClick={() => { onApply(dest.id, pending.items); onClose(); }} style={{ ...mainBtn, marginTop: 4 }}>{ui.cmApply}</button>
          <button onClick={onClose} style={secBtn}>{ui.cmCancel}</button>
        </>
      )}
    </Modal>
  );
}

function AddCategoryRow({ accent, t, onAdd, ui, fs = (px) => px }) {
  const [val, setVal] = useState("");
  const submit = () => { onAdd(val); setVal(""); };
  return (
    <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
      <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder={ui.newCategoryPh} style={{ flex: 1, background: t.surface, border: `1.5px dashed ${t.surfaceAltBorder}`, borderRadius: 8, padding: "9px 11px", color: t.textStrong, fontSize: fs(12.5) }} />
      <button onClick={submit} style={{ background: accent, color: t.onAccent, border: "none", borderRadius: 8, padding: "0 14px", fontWeight: 700, fontSize: fs(12.5), cursor: "pointer" }}>
        <Plus size={14} />
      </button>
    </div>
  );
}
