import { useSyncExternalStore } from 'react';
import type { AnchorHTMLAttributes } from 'react';
const subscribe = (fn: () => void) => {
  window.addEventListener('popstate', fn);
  return () => window.removeEventListener('popstate', fn);
};
export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);
export function navigate(to: string) {
  const destination = new URL(to, window.location.origin);
  const changed =
    window.location.pathname !== destination.pathname || window.location.hash !== destination.hash;
  if (changed) {
    history.pushState(null, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  if (destination.hash)
    requestAnimationFrame(() =>
      document.getElementById(destination.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }),
    );
  else if (changed) window.scrollTo({ top: 0, behavior: 'instant' });
}
export function Link({
  to,
  onClick,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      href={to}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (
          !e.defaultPrevented &&
          e.button === 0 &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.shiftKey &&
          !e.altKey
        ) {
          e.preventDefault();
          navigate(to);
        }
      }}
    >
      {children}
    </a>
  );
}
