import Image from "next/image";
import { cn } from "@/lib/utils";

// Poses are cut from the approved Kyu sticker sheets and stored at /public/kyu/<pose>.webp (320 px max side).
export const KYU_POSES = {
  idle: [288, 251], wave: [281, 257], cheer: [273, 249], sleep: [274, 249], shy: [272, 251], surprised: [279, 252],
  thinking: [273, 263], coffee: [280, 250], perch: [264, 227], confetti: [285, 264], reading: [274, 243],
  laptop: [284, 229], calendar: [298, 247], clipboard: [275, 248], headphones: [277, 240], bell: [276, 239],
  magnifier: [289, 251], done: [276, 244],
  alert: [265, 260], love: [281, 257], graduate: [270, 267], idea: [265, 276], alarm: [289, 265], celebrate: [277, 263],
  question: [270, 257], cozy: [294, 242], star: [287, 260], support: [271, 272], lounge: [275, 272], spotlight: [279, 278],
  gift: [294, 272], butterfly: [257, 276], peek: [266, 241], cool: [270, 259], boba: [262, 260], gaze: [271, 254],
  focus: [285, 254], crown: [266, 264], bubbles: [279, 267], scarf: [279, 260], hide: [268, 233], teddy: [264, 256],
  tuck: [270, 236], notes: [269, 242], sorting: [266, 257], stats: [293, 244], stargazer: [290, 252], study: [318, 251],
} as const;

export type KyuPose = keyof typeof KYU_POSES;

export function kyuPoseSrc(pose: KyuPose) {
  return "/kyu/" + pose + ".webp";
}

// Decorative by default: the surrounding copy carries the meaning, so the sticker is hidden from assistive tech.
// `flip` mirrors the sticker so Kyu faces the other way; the folder and props mirror with it.
export function KyuMascot({ pose, size = 96, className, priority = false, flip = false }: {
  pose: KyuPose; size?: number; className?: string; priority?: boolean; flip?: boolean;
}) {
  const [width, height] = KYU_POSES[pose];
  return (
    <Image src={kyuPoseSrc(pose)} alt="" aria-hidden="true" width={width} height={height} unoptimized priority={priority}
      draggable={false} className={cn("pointer-events-none select-none object-contain", flip && "-scale-x-100", className)}
      style={{ width: size, height: Math.round(size * height / width) }} />
  );
}

/**
 * Kyu sitting behind a card's top edge, so only the head and paws show above it.
 * Render it inside a card that is `relative` with its own background and no z-index, under an `isolate` ancestor:
 * the negative z-index then paints Kyu behind the card but above the page. Leave about `size / 2` of room above
 * the card. Shown from the md breakpoint, where cards have space around them.
 */
export function KyuPeek({ pose, size = 72, side = "right", inset = 20, flip, className }: {
  pose: KyuPose; size?: number; side?: "left" | "right"; inset?: number | string; flip?: boolean; className?: string;
}) {
  const [width, height] = KYU_POSES[pose];
  const rendered = Math.round(size * height / width);
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute -z-10 hidden md:block", className)}
      style={{ top: -Math.round(rendered * 0.52), [side]: inset }}>
      <KyuMascot pose={pose} size={size} flip={flip ?? side === "left"} className="kyu-peek drop-shadow-[0_4px_8px_rgba(20,27,46,0.12)]" />
    </div>
  );
}

// An empty or quiet state: a small Kyu beside a short line, never louder than the content it replaces.
export function KyuEmptyState({ pose, title, children, className, size = 48 }: {
  pose: KyuPose; title: string; children?: React.ReactNode; className?: string; size?: number;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <KyuMascot pose={pose} size={size} className="shrink-0 drop-shadow-[0_6px_10px_rgba(20,27,46,0.10)]" />
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-semibold text-textPrimary">{title}</p>
        {children && <div className="text-xs leading-relaxed text-textSecondary">{children}</div>}
      </div>
    </div>
  );
}
