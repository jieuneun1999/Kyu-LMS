// Stroke icons ported from the CourseBridge prototype.
type P = { size?: number };
const S = ({ size = 16, children, sw = 2 }: P & { children: React.ReactNode; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Logo = () => (
  <S size={18}>
    <path d="M3 16c3-6 15-6 18 0" />
    <path d="M7 12.5V19M12 11v8M17 12.5V19M3 19h18" />
  </S>
);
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
