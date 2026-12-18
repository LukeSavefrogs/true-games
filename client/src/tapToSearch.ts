const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [contenteditable]';

/**
 * Stops Chrome for Android from selecting the tapped word and opening its "Touch to Search" panel:
 * it does so only when nothing handles the tap. Text can still be selected with a long press.
 */
export function preventTapToSearch() {
  document.addEventListener(
    'click',
    (e) => {
      // Links, fields and the like need their default action: styles.css covers their text.
      if (e.target instanceof Element && !e.target.closest(INTERACTIVE)) e.preventDefault();
    },
    { capture: true },
  );
}
