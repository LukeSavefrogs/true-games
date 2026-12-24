/** The sheet on the screen as a PNG, at twice its size at least, so the text stays sharp. */
export async function paperImage(paper: HTMLElement, name: string): Promise<File> {
  const { domToBlob } = await import('modern-screenshot');
  // A sheet still unfolding is saved whole.
  for (const animation of paper.getAnimations({ subtree: true })) animation.finish();
  const image = await domToBlob(paper, {
    scale: Math.max(2, devicePixelRatio),
    // Whole pixels, or the paper can cover the last row only in part.
    height: paper.offsetHeight,
    // The picture ends with the paper: no transparent corners, black in some chats.
    style: { borderRadius: '0', boxShadow: 'none' },
  });
  return new File([image], `${name}.png`, { type: 'image/png' });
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
