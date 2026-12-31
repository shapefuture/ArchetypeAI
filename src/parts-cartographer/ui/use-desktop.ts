import { useEffect, useState } from 'react';

/** The width from which the side menu replaces the bottom dock. Keep in step with responsive.css. */
export const DESKTOP_QUERY = '(min-width: 1024px)';

/** Whether the window is wide enough for the desktop layout. Follows resizing and rotation. */
export function useDesktop(): boolean {
  const [desktop, setDesktop] = useState(() => globalThis.matchMedia?.(DESKTOP_QUERY).matches ?? false);
  useEffect(() => {
    const query = globalThis.matchMedia?.(DESKTOP_QUERY);
    if (!query) return undefined;
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  return desktop;
}
