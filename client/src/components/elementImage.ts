// Not loaded on demand: by then the page could show something else.
import { domToBlob } from 'modern-screenshot';

/** Safari on iPhone leaves bigger images empty. */
const MAX_PIXELS = 16_000_000;

/**
 * An element of the page (e.g. a sheet of paper) as a JPEG, at twice its size at least, so the text stays sharp.
 * Not a PNG: the grain of the paper makes it several times slower to create, and bigger.
 */
export async function elementImage(element: HTMLElement, name: string): Promise<File> {
  // What is still coming in is saved whole.
  for (const animation of element.getAnimations({ subtree: true })) animation.finish();
  const image = await domToBlob(element, {
    type: 'image/jpeg',
    quality: 0.92,
    backgroundColor: getComputedStyle(element).backgroundColor,
    scale: Math.min(
      Math.max(2, devicePixelRatio),
      Math.sqrt(MAX_PIXELS / (element.offsetWidth * element.offsetHeight)),
    ),
    // Whole pixels, or it can cover the last row only in part.
    height: element.offsetHeight,
    // The picture ends with the element.
    style: { borderRadius: '0', boxShadow: 'none' },
  });
  return new File([image], `${name}.jpg`, { type: 'image/jpeg' });
}

/** Whether the device's share menu takes images. */
export const canShareImage = (file: File) => !!navigator.canShare?.({ files: [file] });

/** Opens the share menu (WhatsApp, photos…). Call it right in the click handler: browsers only open it for a fresh tap. */
export async function shareImage(file: File): Promise<void> {
  try {
    await navigator.share({ files: [file] });
  } catch (e) {
    // Closed without choosing an app: nothing to do.
    if (!(e instanceof DOMException && e.name === 'AbortError')) throw e;
  }
}
