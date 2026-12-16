import { useSyncExternalStore } from 'react';

/**
 * Bottom edge of the fixed header in viewport pixels. Its top padding holds
 * the visible part of the banner. Closing the banner changes the border box
 * even if the navigation row and the document scroll position stay the same.
 * All sticky rails share this measurement.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let current = 0;
let observer: ResizeObserver | null = null;
let frame = 0;

/** The fixed site header, told apart from any other `header` on the page. */
function findSiteHeader(): HTMLElement | null {
  const headers = document.querySelectorAll('header');
  for (const header of headers) {
    if (window.getComputedStyle(header).position === 'fixed') return header as HTMLElement;
  }
  return null;
}

function measure(): void {
  const header = findSiteHeader();
  const next = header ? Math.round(header.getBoundingClientRect().bottom) : 0;
  if (next !== current) {
    current = next;
    listeners.forEach((listener) => listener());
  }
}

function scheduleMeasure(): void {
  if (frame !== 0) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    measure();
  });
}

function subscribe(listener: Listener): () => void {
  if (listeners.size === 0 && typeof window !== 'undefined') {
    measure();
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    const header = findSiteHeader();
    if (header && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleMeasure);
      observer.observe(header, { box: 'border-box' });
    }
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      observer?.disconnect();
      observer = null;
    }
  };
}

function getSnapshot(): number {
  return current;
}

/** Zero during prerender, where there is no layout and nothing is scrolled. */
function getServerSnapshot(): number {
  return 0;
}

export function useSiteHeaderBottom(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
