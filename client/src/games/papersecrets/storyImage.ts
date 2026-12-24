const library = () => import('modern-screenshot');

/** Loads what `paperImage` needs, so that the first image doesn't wait for it. */
export const preparePaperImage = () => void library().catch(() => {});

/**
 * The sheet on the screen as a JPEG, at twice its size at least, so the text stays sharp.
 * Not a PNG: the grain of the paper makes it several times slower to create, and bigger.
 */
export async function paperImage(paper: HTMLElement, name: string): Promise<File> {
  const { domToBlob } = await library();
  // A sheet still unfolding is saved whole.
  for (const animation of paper.getAnimations({ subtree: true })) animation.finish();
  const image = await domToBlob(paper, {
    type: 'image/jpeg',
    quality: 0.92,
    backgroundColor: getComputedStyle(paper).backgroundColor,
    scale: Math.max(2, devicePixelRatio),
    // Whole pixels, or the paper can cover the last row only in part.
    height: paper.offsetHeight,
    // The picture ends with the paper.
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
