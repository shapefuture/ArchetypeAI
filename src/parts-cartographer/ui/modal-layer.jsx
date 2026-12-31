import React, { useEffect, useRef } from 'react';

/**
 * Shared keyboard lifecycle for sheets and overlays, including lazy-loaded content. With `modal={false}` (a desktop page
 * beside the side menu) it still takes focus when it opens and closes on Escape, but Tab can leave it for the menu.
 */
export function ModalLayer({ children, label, onClose, modal = true }) {
  const root = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const node = root.current;
    const focusable = () => [...node.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')]
      .filter((element) => !element.disabled && element.getClientRects().length > 0);
    let settled = false; // lazy content replaces a loading screen once; after that a page lets focus go to the menu
    const focus = () => {
      if (node.contains(document.activeElement) || (!modal && settled)) return;
      const first = focusable()[0];
      settled = Boolean(first);
      (first ?? node).focus();
    };
    focus();
    const observer = new MutationObserver(focus);
    observer.observe(node, { childList: true, subtree: true });
    const keydown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close.current(); }
      if (event.key !== 'Tab' || !modal) return;
      const items = focusable();
      const first = items[0] ?? node;
      const last = items.at(-1) ?? node;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    node.addEventListener('keydown', keydown);
    return () => { observer.disconnect(); node.removeEventListener('keydown', keydown); if (previous?.isConnected) previous.focus(); };
  }, [modal]);
  return <div ref={root} role="dialog" aria-modal={modal} aria-label={label} tabIndex={-1} className="modal-layer">{children}</div>;
}
