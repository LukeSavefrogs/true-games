import { t } from '@lingui/core/macro';
import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import { applyUpdate, useUpdateReady } from '../pwa';
import { canReload, isBusy } from '../reloadPaths';
import { ToastClose, ToastDescription, ToastTitle, useNotices } from './ui/Toasts';

/** True if the player has typed something in a field of the page, which a reload would lose. */
const hasTypedText = () =>
  [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some(
    // Base UI's switches and lists hide an input of their own.
    (f) => !['checkbox', 'radio', 'hidden'].includes(f.type) && !f.closest('[aria-hidden="true"]') && f.value !== '',
  );

let touched = false;
for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
  window.addEventListener(type, () => (touched = true), { capture: true, once: true, passive: true });
}

/**
 * True from when the page opens until the player does something. A reload
 * doesn't install a waiting version (the old one keeps serving the page), so
 * one found now is installed at once. No time limit: on a slow connection the
 * download takes a while.
 */
const untouched = () => !touched;

/**
 * Installs a new version of the app by itself, where it can (see canReload), at a moment the
 * reload goes unnoticed: on the next page change, or while the app is in the
 * background (unless something is typed in a field). Never while the player is
 * using a page. A version found before the player touches the page is installed at once.
 */
export function AutoUpdate() {
  const ready = useUpdateReady();
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    const moved = previous.current !== pathname;
    previous.current = pathname;
    if (ready && (moved || untouched()) && canReload(pathname)) applyUpdate();
  }, [ready, pathname]);

  useEffect(() => {
    if (!ready) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden' && canReload(location.pathname) && !hasTypedText()) applyUpdate();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [ready]);

  return null;
}

/** Tells a player in a game that a new version is ready and installs when the game is left. */
export function UpdateToast() {
  const ready = useUpdateReady();
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(false);
  useNotices(
    ready && !closed && isBusy(pathname)
      ? [{ id: 'update', about: ready, content: <UpdateContent />, onClose: () => setClosed(true) }]
      : [],
  );
  return null;
}

function UpdateContent() {
  return (
    <>
      <span className="toast-text">
        <ToastTitle className="with-icon">
          <RefreshCw size={16} /> {t`A new version of the site is ready`}
        </ToastTitle>
        <ToastDescription>{t`It will update by itself when you leave the game.`}</ToastDescription>
      </span>
      <ToastClose />
    </>
  );
}
