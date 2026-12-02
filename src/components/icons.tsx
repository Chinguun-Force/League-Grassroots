// Small stroke icons (no icon font, works offline).
type P = { size?: number };
const base = (size = 20) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true });

export const Back = ({ size }: P) => <svg {...base(size)}><path d="M15 6l-6 6 6 6" /></svg>;
export const Chevron = ({ size }: P) => <svg {...base(size)}><path d="M9 6l6 6-6 6" /></svg>;
export const Check = ({ size }: P) => <svg {...base(size)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const Undo = ({ size }: P) => <svg {...base(size)}><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>;
export const Swap = ({ size }: P) => <svg {...base(size)}><path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4" /></svg>;
export const Play = ({ size = 16 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 5l12 7-12 7z" /></svg>;
export const Pause = ({ size = 16 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>;
export const Star = ({ on, size = 20 }: P & { on?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
    <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z" />
  </svg>
);
export const Warn = ({ size }: P) => <svg {...base(size)} strokeWidth={2.2}><path d="M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></svg>;
export const Info = ({ size }: P) => <svg {...base(size)} strokeWidth={2.2}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>;
