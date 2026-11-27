import type { KyuPose } from "@/components/mascot/kyu-mascot";

// A spring-driven Kyu that lives inside the sign-in card, ported from the approved "Card" design.
// It stands in the middle of the card during the entrance and hops onto the top edge once the form opens,
// following the pointer along that edge. Poses cross-fade inside a small squash so it reads as one cat.

export type RigMode = "center" | "perch";
type Axis = "x" | "y" | "s" | "r" | "q";

const W = 280;
const H = 250;
const K: Record<Axis, number> = { x: 140, y: 150, s: 160, r: 120, q: 420 };
const C: Record<Axis, number> = { x: 18, y: 15, s: 18, r: 12, q: 13 };
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export class KyuRig {
  mode: RigMode = "center";
  centerScale = 0.9;
  aim: number | null = null;
  private pos: Record<Axis, number> = { x: 0, y: -650, s: 0.8, r: 0, q: 0 };
  private vel: Record<Axis, number> = { x: 0, y: 0, s: 0, r: 0, q: 0 };
  private target: Record<Axis, number> = { x: 0, y: 0, s: 0.8, r: 0, q: 0 };
  private current: KyuPose | null = null;
  private lockUntil = 0;
  private queued: KyuPose | null = null;
  private bubbleTimer = 0;
  private frameId = 0;
  private last = 0;
  private breath = 0;

  constructor(
    private stage: HTMLElement,
    private body: HTMLElement,
    private floor: HTMLElement,
    private bubble: HTMLElement,
    private reduce: boolean,
  ) {}

  start() {
    this.pos.x = this.stage.clientWidth / 2;
    this.last = performance.now();
    const tick = (now: number) => { this.frame(now); this.frameId = requestAnimationFrame(tick); };
    this.frameId = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.bubbleTimer);
  }

  // Drop from above the card, as in the entrance.
  drop(from = -650) {
    if (this.reduce) return;
    this.pos.y = from;
    this.vel.y = 0;
  }

  kick(axis: Axis, amount: number) {
    if (!this.reduce) this.vel[axis] += amount;
  }

  pose(name: KyuPose, { force = false, hold = 520 }: { force?: boolean; hold?: number } = {}) {
    const now = performance.now();
    if (name === this.current) { this.queued = null; return; }
    if (now < this.lockUntil && !force) {
      this.queued = name;
      window.setTimeout(() => { if (this.queued) this.pose(this.queued); }, this.lockUntil - now + 5);
      return;
    }
    this.current = name;
    this.queued = null;
    this.lockUntil = now + hold;
    this.kick("q", -1.4);
    this.kick("y", 120);
    window.setTimeout(() => {
      this.body.querySelectorAll<HTMLElement>("[data-pose]").forEach(img => img.toggleAttribute("data-on", img.dataset.pose === name));
    }, this.reduce ? 0 : 70);
  }

  say(text: string, ms = 1600) {
    this.bubble.textContent = text;
    this.bubble.setAttribute("data-show", "");
    window.clearTimeout(this.bubbleTimer);
    this.bubbleTimer = window.setTimeout(() => this.bubble.removeAttribute("data-show"), ms);
  }

  hush() {
    window.clearTimeout(this.bubbleTimer);
    this.bubble.removeAttribute("data-show");
  }

  private aimTargets() {
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    if (this.mode === "center") {
      this.target.x = w / 2;
      this.target.y = h - 22;
      this.target.s = Math.min(this.centerScale, (w - 40) / W);
    } else {
      const min = 72, max = w - 72;
      this.target.x = this.aim == null ? max - 16 : clamp(this.aim, min, max);
      this.target.y = 40;
      this.target.s = Math.min(0.6, (w * 0.4) / W);
    }
  }

  private frame(now: number) {
    const dt = Math.min(0.034, (now - this.last) / 1000);
    this.last = now;
    this.aimTargets();
    const { pos, vel, target } = this;
    if (this.reduce) {
      pos.x = target.x; pos.y = target.y; pos.s = target.s; pos.r = 0; pos.q = 0;
    } else {
      for (const axis of ["x", "y", "s", "r", "q"] as Axis[]) {
        const goal = axis === "r" ? (this.mode === "center" ? 0 : clamp((target.x - pos.x) * 0.06, -9, 9)) : axis === "q" ? 0 : target[axis];
        vel[axis] += ((goal - pos[axis]) * K[axis] - vel[axis] * C[axis]) * dt;
        pos[axis] += vel[axis] * dt;
      }
    }
    this.breath += dt;
    const squash = clamp(pos.q, -0.18, 0.18) + (this.reduce ? 0 : Math.sin(this.breath * 1.7) * 0.009);
    this.body.style.transform = `translate(${pos.x - W / 2}px, ${pos.y - H}px) rotate(${pos.r}deg) scale(${pos.s * (1 - squash * 0.6)}, ${pos.s * (1 + squash)})`;

    if (this.mode === "center") {
      const lift = Math.max(0, target.y - pos.y);
      this.floor.style.transform = `translate(${pos.x}px, ${target.y}px) scale(${(pos.s / 0.8) * (1 - Math.min(0.5, lift / 500))})`;
      this.floor.style.opacity = Math.max(0, 1 - lift / 260).toFixed(2);
    } else {
      this.floor.style.opacity = "0";
    }

    const width = this.stage.clientWidth;
    const top = pos.y - H * pos.s;
    const bubbleWidth = this.bubble.offsetWidth || 90;
    this.bubble.style.transform = `translate(${clamp(pos.x + 52 * pos.s, 8, width - bubbleWidth - 8)}px, ${top - 6}px)`;

    // Landing: squash on impact and bounce a little, the way a kitten lands.
    if (!this.reduce && this.mode === "center" && pos.y > target.y - 2 && vel.y > 380) {
      this.kick("q", -vel.y / 900);
      vel.y *= -0.18;
    }
  }
}

export const RIG_BOX = { width: W, height: H };
