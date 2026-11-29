"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ICheck, IClose, IDown, IMoon, ISun, ISystem } from "./icons";

// ── Same-origin JSON API helper ─────────────────────────────────────────────

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string; fields?: Record<string, string> };

export async function api<T>(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Promise<ApiResult<T>> {
  try {
    const isForm = body instanceof FormData;
    const res = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: isForm || body === undefined ? headers : { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (res.status === 204) return { ok: true, data: undefined as T };
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, status: res.status, message: json?.error?.message ?? "Something went wrong.", fields: json?.error?.fields };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, status: 0, message: "Simulated Microsoft Teams could not be reached. Check your connection and try again." };
  }
}

// ── Toasts ──────────────────────────────────────────────────────────────────

const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast" role="status" aria-live="polite">
          <ICheck />
          {msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

// ── Drawer ──────────────────────────────────────────────────────────────────

export function Drawer({ title, sub, onClose, children, footer }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input, textarea, select, button")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <>
      <button className="scrim" aria-label="Close panel" tabIndex={-1} onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <div className="drawer-h">
          <div><h2 id={titleId}>{title}</h2>{sub && <p className="sub">{sub}</p>}</div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><IClose /></button>
        </div>
        <div className="drawer-b">{children}</div>
        <div className="drawer-f"><span className="sp"><kbd>Esc</kbd> to close</span>{footer}</div>
      </div>
    </>
  );
}

export function Field({ id, label, hint, error, children, optional }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}{optional && <em> (optional)</em>}</label>
      {children}
      {error ? <span className="err" role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

// ── Account / appearance menu ───────────────────────────────────────────────

type Pref = "light" | "dark" | "system";

function applyTheme(pref: Pref) {
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme-pref", pref);
  try { localStorage.setItem("cb-theme", pref); } catch {}
}

export function TopControls({ name, roleLabel, initials, demoAccounts, currentEmail }: {
  name: string; roleLabel: string; initials: string; demoAccounts: { email: string; label: string }[]; currentEmail: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pref, setPref] = useState<Pref>("system");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const p = (document.documentElement.getAttribute("data-theme-pref") as Pref) || "system";
    // Read once after hydration; the inline script already applied the theme before paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPref(p);
    setDark(document.documentElement.getAttribute("data-theme") === "dark");
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const choose = (p: Pref) => { applyTheme(p); setPref(p); setDark(document.documentElement.getAttribute("data-theme") === "dark"); };
  const signOut = async (next?: string) => {
    await api("POST", "/api/auth/logout");
    router.push(next ? `/login?email=${encodeURIComponent(next)}` : "/login");
    router.refresh();
  };
  return (
    <div className="top-r">
      <span className="sim"><i />Simulation Environment</span>
      <button className="icon-btn" aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={() => choose(dark ? "light" : "dark")}>
        {dark ? <ISun /> : <IMoon />}
      </button>
      <div className="acct">
        <button className="av-btn" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="av">{initials}</span><IDown />
        </button>
        {open && (
          <div className="menu">
            <div className="menu-h"><strong>{name}</strong><span>{roleLabel}</span></div>
            {demoAccounts.length > 0 && (
              <>
                <div className="menu-sec">Demo accounts (dev only)</div>
                {demoAccounts.map((a) => (
                  <button key={a.email} className={`menu-i${a.email === currentEmail ? " on" : ""}`} onClick={() => a.email !== currentEmail && signOut(a.email)}>
                    {a.label}<span className="ck"><ICheck /></span>
                  </button>
                ))}
              </>
            )}
            <div className="menu-sec">Appearance</div>
            <div className="menu-row" role="group" aria-label="Theme">
              <button className={pref === "light" ? "on" : ""} aria-pressed={pref === "light"} onClick={() => choose("light")}><ISun />Light</button>
              <button className={pref === "dark" ? "on" : ""} aria-pressed={pref === "dark"} onClick={() => choose("dark")}><IMoon />Dark</button>
              <button className={pref === "system" ? "on" : ""} aria-pressed={pref === "system"} onClick={() => choose("system")}><ISystem />System</button>
            </div>
            <button className="menu-i" onClick={() => signOut()}>Sign out</button>
            <p className="menu-note">Switching demo accounts signs you out; sign in again as the other account. Data is synthetic.</p>
          </div>
        )}
      </div>
    </div>
  );
}
