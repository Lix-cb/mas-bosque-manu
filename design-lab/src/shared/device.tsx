import { NOW } from './data';
import { useViewport } from './viewport';

/**
 * Android system bars drawn over an edge-to-edge screen. The app paints the colour
 * behind them; the system only chooses light or dark icons. Inside the forest the phone
 * has no cellular signal, only the park's Wi-Fi.
 */
export function StatusBar({ background, tone }: { background: string; tone: 'dark' | 'light' }) {
  const { insets } = useViewport();
  const ink = tone === 'dark' ? '#111' : '#fff';
  return (
    <div
      style={{
        height: insets.top,
        background,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 18px 0 22px',
        color: ink,
        fontFamily: 'Roboto, "Segoe UI", system-ui, sans-serif',
        fontSize: 13,
        fontWeight: 500,
        letterSpacing: 0.2,
      }}
      aria-hidden
    >
      <span>{NOW}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <svg width="16" height="12" viewBox="0 0 16 12">
          <path d="M8 11.5 0.6 3.9a10.6 10.6 0 0 1 14.8 0Z" fill={ink} />
        </svg>
        <svg width="14" height="12" viewBox="0 0 14 12">
          <path d="M1 11h12V1Z" fill="none" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M9 3.5l3.5 3.5M12.5 3.5 9 7" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        <svg width="22" height="12" viewBox="0 0 22 12">
          <rect x="0.6" y="0.6" width="18.4" height="10.8" rx="2.4" fill="none" stroke={ink} strokeWidth="1.2" />
          <rect x="2.4" y="2.4" width="10.4" height="7.2" rx="1" fill={ink} />
          <rect x="19.8" y="3.8" width="1.6" height="4.4" rx="0.6" fill={ink} />
        </svg>
      </span>
    </div>
  );
}

/** Gesture navigation area at the bottom; the app's colour runs underneath it. */
export function GestureArea({ background, tone }: { background: string; tone: 'dark' | 'light' }) {
  const { insets } = useViewport();
  return (
    <div
      style={{ height: insets.bottom, background, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      aria-hidden
    >
      <span style={{ width: 108, height: 4, borderRadius: 2, background: tone === 'dark' ? '#1b1b1b' : '#f2f2f2', opacity: 0.85 }} />
    </div>
  );
}
