// Base UI draws some controls as a `span` with a role, and ignores the clicks already cancelled.
const INTERACTIVE =
  'a, button, input, select, textarea, label, summary, [contenteditable], [role=radio], [role=checkbox], [role=switch]';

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
