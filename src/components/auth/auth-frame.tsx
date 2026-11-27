"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { kyuPoseSrc, type KyuPose } from "@/components/mascot/kyu-mascot";
import { KyuRig, RIG_BOX } from "@/components/auth/kyu-rig";
import { cn } from "@/lib/utils";

// loading → ready → opening → open is the sign-in entrance. filing is the hand-off while the server signs in.
type Phase = "loading" | "ready" | "opening" | "open" | "filing";

export type KyuStage = {
  pose: (pose: KyuPose | null, options?: { force?: boolean; hold?: number }) => void;
  say: (text: string, ms?: number) => void;
  nudge: () => void;
  shake: () => void;
  submitting: (on: boolean, name?: string) => void;
};

const noop = () => {};
const StageContext = createContext<KyuStage>({ pose: noop, say: noop, nudge: noop, shake: noop, submitting: noop });

// The form drives Kyu through this: reading the email, covering its eyes on the password, a wobble on an error.
export function useKyuStage() {
  return useContext(StageContext);
}

const RIG_POSES: KyuPose[] = ["sleep", "thinking", "wave", "cheer", "idle", "reading", "laptop", "shy", "surprised", "confetti", "clipboard"];
const SOURCES = [
  { label: "CLASSROOM", line: "Assignments and materials", tone: "bg-kyu-chip-1 text-kyu-chip-1-ink" },
  { label: "COURSE LMS", line: "Deadlines and submissions", tone: "bg-kyu-chip-2 text-kyu-chip-2-ink" },
  { label: "LECTURES", line: "Recordings and transcripts", tone: "bg-kyu-chip-3 text-kyu-chip-3-ink" },
] as const;
const FAN = [{ rot: "-9deg", x: "-104px" }, { rot: "0deg", x: "0px" }, { rot: "9deg", x: "104px" }];
const IDLE_LINES: [KyuPose, string][] = [["idle", ""], ["thinking", "your papers are in here"], ["wave", "tap me!"], ["cheer", ""]];
const SEEN_KEY = "kyu-entrance-seen";

const points = [
  ["One week view.", "Every deadline from every class, in order."],
  ["Your checklist.", "Mark work done for yourself; official status stays separate."],
  ["Kyu keeps it filed.", "New posts land in the right course folder."],
] as const;

function FolderMark() {
  return (
    <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-[11px] bg-primary text-primary-text shadow-xs">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.75C3 5.23 4.23 4 5.75 4H8.8c.73 0 1.43.29 1.94.81l1.12 1.13c.51.52 1.21.81 1.94.81h4.45c1.52 0 2.75 1.23 2.75 2.75v7.25c0 1.52-1.23 2.75-2.75 2.75H5.75C4.23 19.5 3 18.27 3 16.75z" /></svg>
    </span>
  );
}

export function AuthFrame({ title = "Sign in to Kyu", description, pose = "idle", intro = false, children }: {
  title?: string; description: string; pose?: KyuPose; intro?: boolean; children: React.ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>(intro ? "loading" : "open");
  const [status, setStatus] = useState("Waking Kyu up…");
  const [lit, setLit] = useState(0);
  const [filled, setFilled] = useState(false);
  const [welcome, setWelcome] = useState("Welcome back.");
  const stageRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLButtonElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const rig = useRef<KyuRig | null>(null);
  const timers = useRef<number[]>([]);
  const phaseRef = useRef(phase);

  const go = useCallback((next: Phase) => { phaseRef.current = next; setPhase(next); }, []);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);
  const clearTimers = useCallback(() => { timers.current.forEach(window.clearTimeout); timers.current = []; }, []);

  const open = useCallback((instant = false) => {
    const kyu = rig.current;
    if (!kyu) return;
    clearTimers();
    go("opening");
    kyu.pose("cheer", { force: true });
    if (!instant) kyu.say("ta-da!", 1100);
    later(() => {
      kyu.mode = "perch";
      kyu.kick("y", -900);
      kyu.kick("q", 0.9);
      go("open");
      later(() => setFilled(true), 120);
      later(() => { kyu.pose(pose); document.getElementById("email")?.focus({ preventScroll: true }); }, instant ? 300 : 900);
    }, instant ? 0 : 480);
  }, [clearTimers, go, later, pose]);

  const entrance = useCallback(() => {
    const kyu = rig.current;
    if (!kyu) return;
    clearTimers();
    kyu.hush();
    kyu.mode = "center";
    kyu.centerScale = 0.9;
    kyu.aim = null;
    setFilled(false);
    setLit(0);
    setStatus("Waking Kyu up…");
    go("loading");
    kyu.pose("sleep", { force: true });
    kyu.drop();
    ["Making room for Classroom", "Making room for your course LMS", "Making room for your lectures"].forEach((text, index) =>
      later(() => { setLit(index + 1); setStatus(text); kyu.kick("q", -0.6); }, 1300 + index * 300));
    later(() => { kyu.pose("thinking"); kyu.say("hm?", 900); }, 2300);
    later(() => {
      go("ready");
      setStatus("Your folder is ready");
      kyu.pose("wave");
      kyu.say("hi! open me?", 1800);
      try { sessionStorage.setItem(SEEN_KEY, "1"); } catch {}
    }, 3000);
  }, [clearTimers, go, later]);

  useEffect(() => {
    const stage = stageRef.current, body = bodyRef.current, floor = floorRef.current, bubble = bubbleRef.current;
    if (!stage || !body || !floor || !bubble) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const kyu = new KyuRig(stage, body, floor, bubble, reduce);
    rig.current = kyu;
    kyu.start();

    let seen = false;
    try { seen = sessionStorage.getItem(SEEN_KEY) === "1"; } catch {}
    if (intro && !reduce && !seen) entrance();
    else {
      // Returning in the same session, or on the other auth pages: Kyu drops straight onto the card.
      kyu.mode = "perch";
      kyu.drop(-420);
      kyu.pose(pose, { force: true });
      if (intro) open(true);
      else later(() => setFilled(true), 120);
    }

    const onPointer = (event: PointerEvent) => {
      if (kyu.mode !== "perch") return;
      const rect = stage.getBoundingClientRect();
      const near = event.clientX > rect.left - 40 && event.clientX < rect.right + 40 && event.clientY > rect.top - 220 && event.clientY < rect.bottom + 40;
      if (near) kyu.aim = event.clientX - rect.left;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let idleTimer = 0;
    const idle = () => {
      idleTimer = window.setTimeout(() => {
        const typing = document.activeElement instanceof HTMLInputElement;
        if (phaseRef.current === "ready") {
          const [next, line] = IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)];
          kyu.pose(next, { hold: 900 });
          if (line) kyu.say(line, 1500);
        } else if (phaseRef.current === "open" && !typing && Math.random() < 0.5) {
          kyu.pose(Math.random() < 0.5 ? pose : "cheer", { hold: 900 });
        }
        idle();
      }, 4200 + Math.random() * 2200);
    };
    idle();

    return () => {
      kyu.stop();
      rig.current = null;
      window.removeEventListener("pointermove", onPointer);
      window.clearTimeout(idleTimer);
      clearTimers();
    };
    // The rig is built once per mount; the callbacks it calls are stable for the page's props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stageApi = useMemo<KyuStage>(() => ({
    pose: (next, options) => { if (phaseRef.current === "open") rig.current?.pose(next ?? pose, options); },
    say: (text, ms) => rig.current?.say(text, ms),
    nudge: () => rig.current?.kick("q", -0.35),
    shake: () => {
      const stage = stageRef.current;
      if (!stage) return;
      stage.classList.remove("kyu-shake");
      void stage.offsetWidth;
      stage.classList.add("kyu-shake");
      rig.current?.kick("x", 260);
    },
    submitting: (on, name) => {
      const kyu = rig.current;
      if (!kyu) return;
      if (on) {
        if (name) setWelcome("Welcome back, " + name + ".");
        setFilled(false);
        go("filing");
        kyu.hush();
        window.setTimeout(() => {
          kyu.mode = "center";
          kyu.centerScale = 0.58;
          kyu.kick("y", -700);
          kyu.pose("confetti", { force: true, hold: 1600 });
          kyu.say("filing your classes…", 1800);
        }, 260);
        window.setTimeout(() => { if (phaseRef.current === "filing") kyu.pose("clipboard", { hold: 1600 }); }, 2400);
      } else {
        kyu.mode = "perch";
        kyu.kick("y", -600);
        go("open");
        window.setTimeout(() => setFilled(true), 60);
      }
    },
  }), [go, pose]);

  const entering = phase === "loading" || phase === "ready" || phase === "opening";

  return (
    <StageContext.Provider value={stageApi}>
      <div className="kyu-auth h-dvh overflow-y-auto overflow-x-hidden bg-canvas text-ink antialiased">
        <div className="mx-auto grid min-h-dvh w-full max-w-[1180px] grid-cols-1 content-center items-center gap-x-[clamp(40px,6vw,96px)] gap-y-6 px-4 pb-8 pt-6 sm:px-8 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:px-12 lg:py-16">
          <div className="kyu-rise mx-auto w-full max-w-[440px] space-y-4 lg:hidden">
            <span className="flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.02em]"><FolderMark />Kyu</span>
            <p className="text-[32px] font-black leading-[0.98] tracking-[-0.045em] text-ink">Every class,<br />one folder<span className="text-kyu-gold">.</span></p>
          </div>

          <main ref={stageRef} data-phase={phase} data-filled={filled ? "" : undefined} aria-label={title}
            className={cn("kyu-card relative mx-auto w-full max-w-[440px] rounded-[28px] bg-surface shadow-[0_40px_80px_-48px_rgba(20,27,46,0.45),0_2px_6px_-2px_rgba(20,27,46,0.06)] ring-1 ring-hairline transition-[margin] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              // Room above the card is only needed once Kyu sits on its edge.
              entering ? "mt-2" : "mt-[118px] lg:mt-[132px]",
              (entering || phase === "filing") && "min-h-[520px]")}>

            {entering && (
              <div className="flex flex-col items-center gap-3 px-6 pt-11 text-center sm:px-8">
                <div aria-hidden="true" className="text-[56px] font-black leading-none tracking-[-0.06em]">kyu<span className="text-kyu-gold">.</span></div>
                <p role="status" aria-live="polite" className="min-h-[18px] font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{status}</p>
                {phase === "loading" ? (
                  <div aria-hidden="true" className="flex flex-wrap justify-center gap-2">
                    {SOURCES.map((source, index) => (
                      <span key={source.label} className={cn("rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-semibold transition-[opacity,transform] duration-300", source.tone,
                        index < lit ? "-translate-y-0.5 opacity-100" : "opacity-30")}>{source.label}</span>
                    ))}
                  </div>
                ) : (
                  <>
                    <button type="button" onClick={() => open()} disabled={phase !== "ready"}
                      className="mt-1 inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-[14px] bg-primary px-5 text-[15px] font-bold text-primary-text transition-[background-color,opacity] duration-200 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-0">
                      Open your folder
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
                    </button>
                    <span className="text-[12px] text-faint">or tap Kyu</span>
                  </>
                )}
              </div>
            )}

            <div hidden={entering} className={cn("px-6 pb-7 pt-[66px] transition-opacity duration-300 sm:px-8", phase === "filing" && "pointer-events-none opacity-0")}>
              <div className="kyu-reveal mb-5 space-y-1">
                <h1 className="text-[26px] font-extrabold tracking-[-0.035em] text-ink">{title}</h1>
                <p className="text-[13px] text-muted">{description}</p>
              </div>
              {children}
            </div>

            {phase === "filing" && (
              <div aria-live="polite" className="absolute inset-x-0 top-0 flex flex-col items-center gap-2.5 px-6 pt-10 text-center">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Opening your workspace</span>
                <span className="text-[28px] font-extrabold leading-[1.05] tracking-[-0.035em]">{welcome}</span>
                <div aria-hidden="true" className="relative mt-1 h-[118px] w-full">
                  {SOURCES.map((source, index) => (
                    <div key={source.label} style={{ "--i": index, "--rot": FAN[index].rot, "--x": FAN[index].x } as React.CSSProperties}
                      className="kyu-fan absolute left-1/2 top-1.5 -ml-[62px] flex w-[124px] flex-col gap-1.5 rounded-xl bg-kyu-gold-soft p-2.5 text-left shadow-[0_14px_26px_-16px_rgba(10,14,30,0.6)]">
                      <b className={cn("self-start rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-semibold", source.tone)}>{source.label}</b>
                      <span className="text-[11.5px] font-bold leading-tight text-ink">{source.line}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {phase === "loading" && SOURCES.map((source, index) => (
              <div key={source.label} aria-hidden="true" className={cn("kyu-slip pointer-events-none absolute left-1/2 top-[210px] z-[4] -ml-[52px] h-[68px] w-[104px] rounded-[10px] bg-kyu-gold-soft p-2 opacity-0 shadow-[0_10px_20px_-12px_rgba(10,14,30,0.5)]", `kyu-slip-${index + 1}`)}>
                <b className={cn("inline-block rounded-md px-1.5 py-0.5 font-mono text-[9px] font-semibold", source.tone)}>{source.label}</b>
                <i className="mt-2 block h-1 rounded-full bg-kyu-gold/40" /><i className="mt-1.5 block h-1 w-[70%] rounded-full bg-kyu-gold/40" />
              </div>
            ))}

            <div ref={floorRef} aria-hidden="true" className="kyu-floor pointer-events-none absolute left-0 top-0 z-[1] -ml-[110px] -mt-[16px] h-7 w-[220px] rounded-[50%] opacity-0" />
            <button ref={bodyRef} type="button" tabIndex={-1} aria-hidden="true"
              onClick={() => {
                if (phaseRef.current === "ready") { open(); return; }
                rig.current?.kick("y", -620);
                rig.current?.kick("q", 0.8);
                rig.current?.say(["mrrp?", "prrr…", "mew!"][Math.floor(Math.random() * 3)], 1200);
              }}
              style={{ width: RIG_BOX.width, height: RIG_BOX.height }}
              className="kyu-rig absolute left-0 top-0 z-[6] origin-bottom cursor-pointer border-0 bg-transparent p-0">
              {RIG_POSES.map(entry => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={entry} data-pose={entry} src={kyuPoseSrc(entry)} alt="" draggable={false} decoding="async" />
              ))}
            </button>
            <div ref={bubbleRef} aria-hidden="true" className="kyu-bubble pointer-events-none absolute left-0 top-0 z-[9] whitespace-nowrap rounded-[13px_13px_13px_4px] bg-surface px-3 py-1.5 text-[12.5px] font-semibold text-ink opacity-0 shadow-[0_10px_24px_-12px_rgba(10,14,30,0.55)] ring-1 ring-hairline transition-opacity duration-200" />
          </main>

          <section aria-label="About Kyu" className={cn("hidden min-w-0 flex-col gap-5 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex", phase === "loading" && "translate-x-3.5 opacity-0")}>
            <span className="flex items-center gap-2.5 text-xl font-extrabold tracking-[-0.02em]"><FolderMark />Kyu</span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Student workspace · AY 2026–27</span>
            <p className="text-[clamp(48px,5.4vw,80px)] font-black leading-[0.95] tracking-[-0.05em] text-ink [text-wrap:balance]">Every class,<br />one folder<span className="text-kyu-gold">.</span></p>
            <p className="max-w-[40ch] text-[17px] leading-relaxed text-muted">Deadlines, announcements and submissions from Google Classroom and your course LMS, kept in one calm place.</p>
            <ul className="grid max-w-[44ch] gap-2.5">
              {points.map(([lead, rest], index) => (
                <li key={lead} className="flex items-start gap-3 text-sm text-muted">
                  <span aria-hidden="true" className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg bg-kyu-gold-soft font-mono text-[11px] font-bold text-kyu-gold-ink">{String(index + 1).padStart(2, "0")}</span>
                  <span><b className="font-semibold text-ink">{lead}</b> {rest}</span>
                </li>
              ))}
            </ul>
            {intro && (
              <button type="button" onClick={entrance} disabled={entering}
                className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-0">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                Replay the entrance
              </button>
            )}
          </section>

          <p className="mx-auto max-w-[440px] text-center text-[11px] leading-normal text-faint lg:col-span-2 lg:max-w-none">Access is governed by Quezon City University student data privacy guidelines.</p>
        </div>
      </div>
    </StageContext.Provider>
  );
}
