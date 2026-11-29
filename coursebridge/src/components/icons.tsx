import { useId } from "react";
// Stroke icons for the simulated Teams workspace.
type P = { size?: number };
const S = ({ size = 16, children, sw = 2 }: P & { children: React.ReactNode; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/** The Microsoft Teams mark, shown because this is Kyu’s simulated Teams environment. */
export function Logo() {
  const gradient = useId();
  return (
    <svg
      viewBox="0 0 256 239"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      width={22}
      height={21}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradient}
          x1="17.37%"
          y1="-6.51%"
          x2="82.63%"
          y2="106.51%"
        >
          <stop stopColor="#5A62C3" offset="0%" />
          <stop stopColor="#4D55BD" offset="50%" />
          <stop stopColor="#3940AB" offset="100%" />
        </linearGradient>
      </defs>
      <g>
        {/* Right figure body */}
        <path
          d="M178.563 89.302h66.125C250.936 89.302 256 94.367 256 100.614v60.231c0 22.96-18.613 41.573-41.573 41.573h-.197c-22.96 0-41.576-18.61-41.579-41.57v-65.634c0-3.265 2.647-5.912 5.912-5.912z"
          fill="#5059C9"
        />
        {/* Right figure head */}
        <circle cx="223.256" cy="50.605" r="26.791" fill="#5059C9" />
        {/* Left figure head */}
        <circle cx="139.907" cy="38.698" r="38.698" fill="#7B83EB" />
        {/* Center figure body */}
        <path
          d="M191.506 89.302H82.355c-6.173.153-11.056 5.276-10.913 11.449v68.697c-.862 37.044 28.445 67.785 65.488 68.692 37.043-.907 66.35-31.648 65.488-68.692v-68.697c.143-6.173-4.74-11.296-10.912-11.449z"
          fill="#7B83EB"
        />
        {/* Subtle depth shadows */}
        <path
          d="M142.884 89.302v96.268c-.03 4.415-2.705 8.381-6.787 10.062a11.16 11.16 0 01-4.108.833H76.681c-.774-1.964-1.488-3.929-2.084-5.953-2.084-6.832-3.147-13.934-3.155-21.076V100.733c-.143-6.163 4.732-11.278 10.895-11.431h60.547z"
          fill="#000000"
          opacity="0.1"
        />
        <path
          d="M136.93 89.302v102.222c0 1.411-.284 2.808-.834 4.108-1.68 4.082-5.646 6.757-10.061 6.787H79.48c-1.013-1.965-1.965-3.93-2.8-5.954-.833-2.024-1.488-3.929-2.083-5.953-2.084-6.832-3.148-13.934-3.156-21.076V100.733c-.143-6.163 4.732-11.278 10.895-11.431H136.93z"
          fill="#000000"
          opacity="0.2"
        />
        {/* Foreground badge with gradient */}
        <rect
          x="0"
          y="53.581"
          width="130.977"
          height="130.977"
          rx="10.913"
          fill={"url(#" + gradient + ")"}
        />
        {/* Monogram "T" */}
        <polygon
          points="94.208 95.125 72.388 95.125 72.388 154.541 58.487 154.541 58.487 95.125 36.769 95.125 36.769 83.599 94.208 83.599"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}
export const IOverview = () => (
  <S>
    <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
  </S>
);
export const IClasses = () => (
  <S><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></S>
);
export const IAssignments = () => (
  <S><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 11h6M9 15h4" /></S>
);
export const IMaterials = () => <S><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></S>;
export const IAnnouncements = () => (
  <S><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></S>
);
export const IPlus = ({ size = 14 }: P) => <S size={size} sw={2.4}><path d="M12 5v14M5 12h14" /></S>;
export const IChevron = ({ size = 13 }: P) => <S size={size} sw={2.2}><path d="M9 6l6 6-6 6" /></S>;
export const IBack = () => <S size={15}><path d="M15 18l-6-6 6-6" /></S>;
export const IArrowGo = () => <S size={15}><path d="M5 12h14M13 6l6 6-6 6" /></S>;
export const IStatGo = () => <S><path d="M7 17L17 7M9 7h8v8" /></S>;
export const IClose = () => <S><path d="M6 6l12 12M18 6L6 18" /></S>;
export const IUpload = () => (
  <S size={18}><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></S>
);
export const ICheck = ({ size = 15 }: P) => <S size={size} sw={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></S>;
export const IInfo = () => <S size={14}><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></S>;
export const IDown = () => <S size={14}><path d="M6 9l6 6 6-6" /></S>;
export const ISun = () => <S size={17}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></S>;
export const IMoon = () => <S size={17}><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" /></S>;
export const ISystem = () => <S><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></S>;
export const IDownload = () => <S size={14}><path d="M12 4v12M7 11l5 5 5-5" /><path d="M4 20h16" /></S>;
