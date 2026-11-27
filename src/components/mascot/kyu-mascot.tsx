import Image from "next/image";
import { cn } from "@/lib/utils";

// Poses are cut from the approved Kyu sticker sheets and stored at /public/kyu/<pose>.webp (320 px max side).
export const KYU_POSES = {
  idle: [288, 251], wave: [281, 257], cheer: [273, 249], sleep: [274, 249], shy: [272, 251], surprised: [279, 252],
  thinking: [273, 263], coffee: [280, 250], perch: [264, 227], confetti: [285, 264], reading: [274, 243],
  laptop: [284, 229], calendar: [298, 247], clipboard: [275, 248], headphones: [277, 240], bell: [276, 239],
  magnifier: [289, 251], done: [276, 244],
} as const;

export type KyuPose = keyof typeof KYU_POSES;

export function kyuPoseSrc(pose: KyuPose) {
  return "/kyu/" + pose + ".webp";
}

// Decorative by default: the surrounding copy carries the meaning, so the sticker is hidden from assistive tech.
export function KyuMascot({ pose, size = 96, className, priority = false }: {
  pose: KyuPose; size?: number; className?: string; priority?: boolean;
}) {
  const [width, height] = KYU_POSES[pose];
  return (
    <Image src={kyuPoseSrc(pose)} alt="" aria-hidden="true" width={width} height={height} unoptimized priority={priority}
      draggable={false} className={cn("pointer-events-none select-none object-contain", className)}
      style={{ width: size, height: Math.round(size * height / width) }} />
  );
}

// An empty or quiet state: a small Kyu beside a short line, never louder than the content it replaces.
export function KyuEmptyState({ pose, title, children, className, size = 72 }: {
  pose: KyuPose; title: string; children?: React.ReactNode; className?: string; size?: number;
}) {
  return (
    <div className={cn("flex items-center gap-3.5 py-2", className)}>
      <KyuMascot pose={pose} size={size} className="shrink-0 drop-shadow-[0_6px_10px_rgba(20,27,46,0.10)]" />
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-semibold text-textPrimary">{title}</p>
        {children && <div className="text-xs leading-relaxed text-textSecondary">{children}</div>}
      </div>
    </div>
  );
}
