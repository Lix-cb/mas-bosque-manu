import type { ReactNode } from 'react';

import type { ScreenId } from '../directions/types';
import { ViewportProvider } from '../shared/viewport';

export type Device = { w: number; h: number; label: string };

/** Phone widths asked for in the brief, with common Android heights. */
export const PHONES: Device[] = [
  { w: 320, h: 640, label: '320' },
  { w: 360, h: 800, label: '360' },
  { w: 390, h: 844, label: '390' },
  { w: 430, h: 932, label: '430' },
];

/** Panel windows: desktop, laptop, tablet landscape, tablet portrait and phone. */
export const PANELS: Device[] = [
  { w: 1440, h: 900, label: '1440' },
  { w: 1280, h: 800, label: '1280' },
  { w: 1024, h: 768, label: '1024' },
  { w: 768, h: 1024, label: '768' },
  { w: 390, h: 844, label: '390' },
];

export const PHONE_BEZEL = 10;
export const DESKTOP_BAR = 30;
const PHONE_INSETS = { top: 28, bottom: 20 };

export function outerSize(screen: ScreenId, device: Device): { w: number; h: number } {
  return screen === 'admin'
    ? { w: device.w, h: device.h + DESKTOP_BAR }
    : { w: device.w + PHONE_BEZEL * 2, h: device.h + PHONE_BEZEL * 2 };
}

/**
 * Shows a frame at a display scale. The content inside keeps its real size (the
 * layout reflows from the device width), only the drawing is zoomed, so vector text
 * and shapes stay sharp at any zoom.
 */
export function Scaled({ w, h, scale, children }: { w: number; h: number; scale: number; children: ReactNode }) {
  return (
    <div style={{ width: w * scale, height: h * scale, position: 'relative', flexShrink: 0 }}>
      <div style={{ width: w, height: h, position: 'absolute', top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        {children}
      </div>
    </div>
  );
}

export function Frame({ screen, device, children }: { screen: ScreenId; device: Device; children: ReactNode }) {
  if (screen === 'admin') {
    return (
      <div className="lab-desktop" style={{ width: device.w, height: device.h + DESKTOP_BAR }}>
        <div className="lab-desktop-bar" aria-hidden>
          <span>192.168.1.10:5173/panel · red local del parque</span>
        </div>
        <div className="lab-desktop-screen" style={{ width: device.w, height: device.h }}>
          <ViewportProvider value={{ width: device.w, height: device.h, insets: { top: 0, bottom: 0 } }}>{children}</ViewportProvider>
        </div>
      </div>
    );
  }
  return (
    <div className="lab-phone" style={{ width: device.w + PHONE_BEZEL * 2, height: device.h + PHONE_BEZEL * 2 }}>
      <div className="lab-phone-screen" style={{ width: device.w, height: device.h }}>
        <ViewportProvider value={{ width: device.w, height: device.h, insets: PHONE_INSETS }}>{children}</ViewportProvider>
        <span className="lab-phone-camera" aria-hidden />
      </div>
    </div>
  );
}
