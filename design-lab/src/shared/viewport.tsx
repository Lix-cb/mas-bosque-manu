import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

/**
 * What a screen knows about its window, like React Native's useWindowDimensions plus
 * the safe-area insets. Screens choose their structure from these numbers, never from
 * the browser window, so every frame in the lab reflows at its own size.
 */
export type Viewport = {
  width: number;
  height: number;
  /** Status bar and gesture area on phones; zero on the desktop frame. */
  insets: { top: number; bottom: number };
};

const ViewportContext = createContext<Viewport>({ width: 390, height: 844, insets: { top: 28, bottom: 20 } });

export function ViewportProvider({ value, children }: { value: Viewport; children: ReactNode }) {
  return <ViewportContext.Provider value={value}>{children}</ViewportContext.Provider>;
}

export function useViewport(): Viewport {
  return useContext(ViewportContext);
}

/** Material 3 window size classes for the phone apps. */
export function windowClass(width: number): 'compact' | 'medium' | 'expanded' {
  if (width >= 840) return 'expanded';
  if (width >= 600) return 'medium';
  return 'compact';
}

/** Phone width steps used by the mobile screens (dp). */
export function phoneStep(width: number): 'xs' | 'sm' | 'md' | 'lg' {
  if (width < 350) return 'xs';
  if (width < 380) return 'sm';
  if (width < 415) return 'md';
  return 'lg';
}

/** Layout steps of the admin panel (CSS px). */
export function panelStep(width: number): 'phone' | 'tablet' | 'desktop' | 'wide' {
  if (width < 700) return 'phone';
  if (width < 1100) return 'tablet';
  if (width < 1360) return 'desktop';
  return 'wide';
}

/** onLayout equivalent: the measured size of an element. */
export function useMeasure<T extends HTMLElement>(): [RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
