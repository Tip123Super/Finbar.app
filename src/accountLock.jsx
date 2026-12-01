// Password per singolo conto di Finbar.
// È un BLOCCO NELL'APP: finché non si scrive la password non si vede nessun dato del conto. Non è una cifratura:
// i dati restano leggibili da chi conosce il codice di sincronizzazione. Nell'account si salva solo l'impronta della
// password (PBKDF2-SHA256 con sale casuale), mai la password; lo stesso per il codice di recupero.
//
//   account.lock = { v: 1, it: 150000, salt, hash, rsalt, rhash }

import React, { useState, useEffect } from "react";
import { Lock, Eye, EyeOff, Copy, KeyRound } from "lucide-react";

export const LOCK_ITERATIONS = 150000;
export const LOCK_SECRET_RE = /^[A-Za-z0-9]{4,6}$/;
export const isValidSecret = (s) => LOCK_SECRET_RE.test(String(s || ""));

// ---------- crittografia ----------
const enc = new TextEncoder();
const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

async function derive(secret, saltB64, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: fromB64(saltB64), iterations, hash: "SHA-256" }, key, 256);
  return toB64(new Uint8Array(bits));
}
// confronto a tempo costante
function sameHash(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Codice di recupero: 8 caratteri senza quelli ambigui (0/O, 1/I), mostrato come XXXX-XXXX.
const REC_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newRecoveryCode() {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => REC_ALPHABET[b % REC_ALPHABET.length]).join("");
}
export const normalizeRecovery = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
export const formatRecovery = (code) => { const c = normalizeRecovery(code); return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c; };

// Crea il blocco per una password. Ritorna { lock, recoveryCode } (il codice va mostrato UNA volta e non si salva).
export async function makeLock(secret) {
  if (!isValidSecret(secret)) throw new Error("invalid-secret");
  const recoveryCode = newRecoveryCode();
  const salt = toB64(randomBytes(16));
  const rsalt = toB64(randomBytes(16));
  const [hash, rhash] = await Promise.all([derive(secret, salt, LOCK_ITERATIONS), derive(recoveryCode, rsalt, LOCK_ITERATIONS)]);
  return { lock: { v: 1, it: LOCK_ITERATIONS, salt, hash, rsalt, rhash }, recoveryCode };
}
export async function checkSecret(lock, secret) {
  if (!lock || !lock.salt || !lock.hash) return false;
  try { return sameHash(await derive(String(secret || ""), lock.salt, lock.it || LOCK_ITERATIONS), lock.hash); } catch { return false; }
}
export async function checkRecovery(lock, code) {
  if (!lock || !lock.rsalt || !lock.rhash) return false;
  try { return sameHash(await derive(normalizeRecovery(code), lock.rsalt, lock.it || LOCK_ITERATIONS), lock.rhash); } catch { return false; }
}

// ---------- tentativi sbagliati (solo su questo dispositivo) ----------
// Dopo 5 errori: 30 secondi di attesa, poi il doppio a ogni errore, fino a 5 minuti.
const failsKey = (accountId) => `finex:lock-fails:${accountId}`;
export const waitSecondsFor = (fails) => (fails < 5 ? 0 : Math.min(300, 30 * 2 ** (fails - 5)));
async function readFails(accountId) {
  try {
    const r = await window.storage.get(failsKey(accountId), false);
    const v = r && r.value ? JSON.parse(r.value) : null;
    return v && Number.isFinite(v.n) ? v : { n: 0, until: 0 };
  } catch { return { n: 0, until: 0 }; }
}
async function writeFails(accountId, v) {
  try { await window.storage.set(failsKey(accountId), JSON.stringify(v), false); } catch {}
}

const fill = (str, vars) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(v), str);

// ---------- campo password ----------
function SecretInput({ value, onChange, placeholder, t, fs, ui, autoFocus, onEnter, mono = true }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: "relative", marginBottom: 12 }}>
      <input
        type={show ? "text" : "password"}
        value={value}
        autoFocus={autoFocus}
        maxLength={6}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 6))}
        onKeyDown={(e) => { if (e.key === "Enter" && onEnter) onEnter(); }}
        style={{ width: "100%", padding: "12px 44px 12px 14px", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(16), letterSpacing: show ? 1 : 2, fontFamily: mono ? "'JetBrains Mono', monospace" : undefined }}
      />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? ui.lkHide : ui.lkShow}
        style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", width: 36, height: 36, background: "none", border: "none", color: t.textMuted, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

const errBox = (t, fs, text) => (
  <div style={{ fontSize: fs(12), color: "#FF7A6B", background: "rgba(255,122,107,0.08)", border: "1px solid #4A2A2A", borderRadius: 8, padding: "8px 10px", marginBottom: 12, lineHeight: 1.45 }}>{text}</div>
);

// ---------- schermata di blocco (a tutto schermo, al posto dell'app) ----------
export function LockScreen({ account, accounts, t, fs = (px) => px, ui, unlockedId, onUnlock, onRecovered, onSwitch }) {
  const [secret, setSecret] = useState("");
  const [rec, setRec] = useState("");
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0); // secondi di attesa rimasti
  const [fails, setFails] = useState({ n: 0, until: 0 });

  useEffect(() => {
    let alive = true;
    readFails(account.id).then((v) => { if (alive) { setFails(v); setWait(Math.max(0, Math.ceil((v.until - Date.now()) / 1000))); } });
    return () => { alive = false; };
  }, [account.id]);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, [wait > 0]); // eslint-disable-line

  const registerFail = async () => {
    const n = fails.n + 1;
    const secs = waitSecondsFor(n);
    const v = { n, until: secs ? Date.now() + secs * 1000 : 0 };
    setFails(v); setWait(secs);
    await writeFails(account.id, v);
  };
  const clearFails = async () => { setFails({ n: 0, until: 0 }); await writeFails(account.id, { n: 0, until: 0 }); };

  const submit = async () => {
    if (busy || wait > 0) return;
    setBusy(true); setError("");
    const ok = await checkSecret(account.lock, secret);
    if (ok) { await clearFails(); setSecret(""); onUnlock(); }
    else { setError(ui.lkErrWrong); setSecret(""); await registerFail(); }
    setBusy(false);
  };
  const submitRecovery = async () => {
    if (busy || wait > 0) return;
    setBusy(true); setError("");
    const ok = await checkRecovery(account.lock, rec);
    if (ok) { await clearFails(); setRec(""); onRecovered(); }
    else { setError(ui.lkRecWrong); setRec(""); await registerFail(); }
    setBusy(false);
  };

  const others = Object.values(accounts).filter((a) => a.id !== account.id);
  const primary = { width: "100%", padding: "13px 0", borderRadius: 11, border: "none", background: t.accent, color: t.onAccent, fontSize: fs(14), fontWeight: 700, cursor: "pointer", marginBottom: 10 };
  const link = { background: "none", border: "none", color: t.textMuted, fontSize: fs(12.5), cursor: "pointer", padding: "8px 0", textDecoration: "underline" };
  const waitMsg = wait > 0 ? errBox(t, fs, fill(ui.lkErrWait, { n: String(wait) })) : null;

  return (
    <div style={{ minHeight: "100vh", background: t.bgGrad, color: t.textStrong, fontFamily: "'Inter', sans-serif", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <style>{`* { box-sizing: border-box; } button { font-family: inherit; } ::placeholder { color: ${t.textMuted}; } button:focus-visible, input:focus-visible { outline: 2px solid ${t.accent}; outline-offset: 2px; }`}</style>
      <div style={{ width: "100%", maxWidth: 380, textAlign: "center" }}>
        <div style={{ width: 58, height: 58, borderRadius: "50%", background: `${t.accent}22`, color: t.accent, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
          <Lock size={26} />
        </div>
        <div style={{ fontSize: fs(18), fontWeight: 700, color: t.textStrong, marginBottom: 4, wordBreak: "break-word" }}>{account.name}</div>
        <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.5, marginBottom: 20 }}>{forgot ? ui.lkRecDescInput : ui.lkLockedDesc}</div>

        {!forgot ? (
          <div style={{ textAlign: "left" }}>
            <SecretInput value={secret} onChange={(v) => { setSecret(v); setError(""); }} placeholder={ui.lkPassword} t={t} fs={fs} ui={ui} autoFocus onEnter={submit} />
            {error && errBox(t, fs, error)}
            {waitMsg}
            <button onClick={submit} disabled={busy || wait > 0 || secret.length < 4} style={{ ...primary, opacity: busy || wait > 0 || secret.length < 4 ? 0.5 : 1 }}>{ui.lkUnlock}</button>
            <div style={{ textAlign: "center" }}><button onClick={() => { setForgot(true); setError(""); }} style={link}>{ui.lkForgot}</button></div>
          </div>
        ) : (
          <div style={{ textAlign: "left" }}>
            <input
              value={formatRecovery(rec)}
              maxLength={9}
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              placeholder="XXXX-XXXX"
              onChange={(e) => { setRec(normalizeRecovery(e.target.value)); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") submitRecovery(); }}
              style={{ width: "100%", padding: "12px 14px", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(16), letterSpacing: 2, textAlign: "center", fontFamily: "'JetBrains Mono', monospace", marginBottom: 12 }}
            />
            {error && errBox(t, fs, error)}
            {waitMsg}
            <button onClick={submitRecovery} disabled={busy || wait > 0 || rec.length < 8} style={{ ...primary, opacity: busy || wait > 0 || rec.length < 8 ? 0.5 : 1 }}>{ui.lkRecUse}</button>
            <div style={{ textAlign: "center" }}><button onClick={() => { setForgot(false); setError(""); }} style={link}>{ui.lkBackToPwd}</button></div>
          </div>
        )}

        {others.length > 0 && (
          <div style={{ marginTop: 22, paddingTop: 16, borderTop: `1px solid ${t.surfaceBorder}`, textAlign: "left" }}>
            <div style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 8 }}>{ui.lkOtherAcc}</div>
            {others.map((a) => (
              <button key={a.id} onClick={() => onSwitch(a.id)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "11px 14px", marginBottom: 8, borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(13.5), fontWeight: 600, cursor: "pointer" }}>
                <span style={{ wordBreak: "break-word", textAlign: "left" }}>{a.name}</span>
                {a.lock && unlockedId !== a.id && <Lock size={14} color={t.textMuted} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- sezione "Password del conto" nelle Impostazioni ----------
export function LockSettings({ account, t, fs = (px) => px, ui, onSetLock, onRemoveLock, onLockNow }) {
  const hasLock = !!account.lock;
  const [mode, setMode] = useState(hasLock ? "menu" : "set"); // menu | set | change | remove
  const [current, setCurrent] = useState("");
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null); // { lock, recoveryCode }: da confermare dopo aver salvato il codice
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");

  useEffect(() => { setMode(account.lock ? "menu" : "set"); }, [account.id, !!account.lock]); // eslint-disable-line

  const reset = () => { setCurrent(""); setPw1(""); setPw2(""); setError(""); };
  const btn = { width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 0", borderRadius: 10, border: `1px solid ${t.surfaceBorder}`, background: t.surface, color: t.textStrong, fontSize: fs(13), fontWeight: 600, cursor: "pointer", marginBottom: 8 };
  const primary = { ...btn, border: "none", background: t.accent, color: t.onAccent, fontWeight: 700 };
  const label = { display: "block", fontSize: fs(12), color: t.textMuted, marginBottom: 5 };

  const startSet = async () => {
    if (busy) return;
    if (!isValidSecret(pw1)) { setError(ui.lkErrFormat); return; }
    if (pw1 !== pw2) { setError(ui.lkErrMismatch); return; }
    setBusy(true); setError("");
    try {
      if (mode === "change") {
        if (!(await checkSecret(account.lock, current))) { setError(ui.lkErrWrong); setBusy(false); return; }
      }
      setPending(await makeLock(pw1));
      setSaved(false); setCopied(false);
    } catch { setError(ui.lkErrFormat); }
    setBusy(false);
  };
  const confirmPending = () => {
    onSetLock(pending.lock);
    setDoneMsg(mode === "change" ? ui.lkChanged : ui.lkSavedMsg);
    setPending(null); reset(); setMode("menu");
  };
  const doRemove = async () => {
    if (busy) return;
    setBusy(true); setError("");
    if (!(await checkSecret(account.lock, current))) { setError(ui.lkErrWrong); setBusy(false); return; }
    onRemoveLock();
    setDoneMsg(ui.lkRemoved);
    reset(); setMode("set"); setBusy(false);
  };
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(formatRecovery(pending.recoveryCode)); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {}
  };

  // codice di recupero da salvare (si mostra una sola volta; il blocco si attiva solo dopo la conferma)
  if (pending) {
    return (
      <>
        <div style={{ fontSize: fs(13), fontWeight: 700, color: t.textStrong, marginBottom: 6 }}>{ui.lkRecTitle}</div>
        <div style={{ fontSize: fs(12), color: t.textMuted, lineHeight: 1.55, marginBottom: 14 }}>{ui.lkRecDesc}</div>
        <div style={{ textAlign: "center", fontSize: fs(24), fontWeight: 700, letterSpacing: 3, fontFamily: "'JetBrains Mono', monospace", color: t.textStrong, background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 12, padding: "16px 8px", marginBottom: 12, userSelect: "all" }}>{formatRecovery(pending.recoveryCode)}</div>
        <button onClick={copyCode} style={btn}><Copy size={14} /> {copied ? ui.lkRecCopied : ui.lkRecCopy}</button>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: fs(12.5), color: t.textPrimary, lineHeight: 1.45, margin: "14px 0", cursor: "pointer" }}>
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} style={{ marginTop: 2, width: 16, height: 16, accentColor: t.accent }} />
          <span>{ui.lkRecSaved}</span>
        </label>
        <button onClick={confirmPending} disabled={!saved} style={{ ...primary, opacity: saved ? 1 : 0.5 }}>{ui.lkRecDone}</button>
      </>
    );
  }

  return (
    <>
      <div style={{ fontSize: fs(12.5), color: t.textMuted, lineHeight: 1.6, marginBottom: 10 }}>{ui.lkIntro}</div>
      <div style={{ fontSize: fs(11.5), color: t.textMuted, lineHeight: 1.55, background: t.surfaceRow, border: `1px solid ${t.surfaceBorder}`, borderRadius: 10, padding: "9px 11px", marginBottom: 16 }}>{ui.lkNote}</div>
      {doneMsg && <div style={{ fontSize: fs(12.5), color: "#2ECC71", marginBottom: 12 }}>{doneMsg}</div>}

      {mode === "menu" && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: fs(13), fontWeight: 600, color: t.textStrong, marginBottom: 12 }}><Lock size={15} color={t.accent} /> {ui.lkOn}</div>
          <button onClick={onLockNow} style={primary}><Lock size={14} /> {ui.lkLockNow}</button>
          <button onClick={() => { reset(); setDoneMsg(""); setMode("change"); }} style={btn}><KeyRound size={14} /> {ui.lkChange}</button>
          <button onClick={() => { reset(); setDoneMsg(""); setMode("remove"); }} style={btn}>{ui.lkRemove}</button>
        </>
      )}

      {(mode === "set" || mode === "change") && (
        <>
          {mode === "change" && (<><label style={label}>{ui.lkCurrent}</label><SecretInput value={current} onChange={(v) => { setCurrent(v); setError(""); }} placeholder="••••" t={t} fs={fs} ui={ui} /></>)}
          <label style={label}>{ui.lkNew}</label>
          <SecretInput value={pw1} onChange={(v) => { setPw1(v); setError(""); }} placeholder="••••" t={t} fs={fs} ui={ui} />
          <label style={label}>{ui.lkRepeat}</label>
          <SecretInput value={pw2} onChange={(v) => { setPw2(v); setError(""); }} placeholder="••••" t={t} fs={fs} ui={ui} onEnter={startSet} />
          <div style={{ fontSize: fs(11.5), color: t.textMuted, marginBottom: 12 }}>{ui.lkRules}</div>
          {error && errBox(t, fs, error)}
          <button onClick={startSet} disabled={busy} style={{ ...primary, opacity: busy ? 0.6 : 1 }}>{mode === "change" ? ui.lkChange : ui.lkSet}</button>
          {mode === "change" && <button onClick={() => { reset(); setMode("menu"); }} style={btn}>{ui.lkCancel}</button>}
        </>
      )}

      {mode === "remove" && (
        <>
          <label style={label}>{ui.lkCurrent}</label>
          <SecretInput value={current} onChange={(v) => { setCurrent(v); setError(""); }} placeholder="••••" t={t} fs={fs} ui={ui} onEnter={doRemove} />
          {error && errBox(t, fs, error)}
          <button onClick={doRemove} disabled={busy} style={{ ...primary, opacity: busy ? 0.6 : 1 }}>{ui.lkRemove}</button>
          <button onClick={() => { reset(); setMode("menu"); }} style={btn}>{ui.lkCancel}</button>
        </>
      )}
    </>
  );
}
