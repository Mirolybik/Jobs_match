import { useEffect, useRef, useState } from 'react';

type Theme = 'light' | 'dark';
const THEME_KEY = 'jobsmatch.theme';

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}
function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content', theme === 'dark' ? '#101813' : '#f3f6f0',
  );
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      const next = savedTheme() || systemTheme();
      applyTheme(next);
      setTheme(next);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) sync();
    };
    const system = () => { if (!savedTheme()) sync(); };
    window.addEventListener('storage', storage);
    media.addEventListener('change', system);
    return () => {
      window.removeEventListener('storage', storage);
      media.removeEventListener('change', system);
    };
  }, []);
  const label = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        setTheme(next);
        try { localStorage.setItem(THEME_KEY, next); } catch { /* The current tab still changes theme. */ }
      }}
    >
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {theme === 'dark' ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          </>
        ) : <path d="M20.9 13A9 9 0 0 1 11 3.1a9 9 0 1 0 9.9 9.9Z" />}
      </svg>
    </button>
  );
}

export function CustomCursor() {
  const root = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = root.current, point = dot.current, halo = ring.current;
    if (!el || !point || !halo) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const forced = matchMedia('(forced-colors: active)');
    let frame = 0, visible = false;
    let x = 0, y = 0, rx = 0, ry = 0;
    const capable = () => fine.matches && !reduced.matches && !forced.matches;
    const hide = () => {
      visible = false;
      el.classList.remove('is-visible', 'is-pressed');
      delete document.documentElement.dataset.customCursor;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const paint = () => {
      rx += (x - rx) * 0.3;
      ry += (y - ry) * 0.3;
      halo.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0) translate(-50%,-50%)';
      frame = visible && Math.abs(x - rx) + Math.abs(y - ry) > 0.2
        ? requestAnimationFrame(paint) : 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !capable()) { hide(); return; }
      const target = event.target instanceof Element ? event.target : null;
      const textInput = target?.closest('textarea,[contenteditable="true"],input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])');
      if (textInput) { hide(); return; }
      x = event.clientX; y = event.clientY;
      if (!visible) { rx = x; ry = y; }
      const control = target?.closest('a,button,summary,select,label,[role="button"],input');
      el.dataset.mode = control && !control.matches(':disabled,[aria-disabled="true"]') ? 'pointer' : 'default';
      visible = true;
      el.classList.add('is-visible');
      document.documentElement.dataset.customCursor = 'active';
      point.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)';
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const down = () => { if (visible) el.classList.add('is-pressed'); };
    const up = () => el.classList.remove('is-pressed');
    const key = (event: KeyboardEvent) => { if (event.key === 'Tab') hide(); };
    const sync = () => { if (!capable()) hide(); };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', move, { passive: true });
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', hide);
    document.addEventListener('keydown', key);
    window.addEventListener('blur', hide);
    window.addEventListener('scroll', hide, { passive: true });
    fine.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    forced.addEventListener('change', sync);
    return () => {
      hide();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', move);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', hide);
      document.removeEventListener('keydown', key);
      window.removeEventListener('blur', hide);
      window.removeEventListener('scroll', hide);
      fine.removeEventListener('change', sync);
      reduced.removeEventListener('change', sync);
      forced.removeEventListener('change', sync);
    };
  }, []);
  return (
    <div className="custom-cursor" ref={root} aria-hidden="true">
      <span className="custom-cursor-ring" ref={ring} />
      <span className="custom-cursor-dot" ref={dot} />
    </div>
  );
}
