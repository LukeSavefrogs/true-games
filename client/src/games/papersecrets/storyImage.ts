/** The sheet on the screen as a PNG, at twice its size at least, so the text stays sharp. */
async function paperImage(paper: HTMLElement): Promise<Blob> {
  const { domToBlob } = await import('modern-screenshot');
  // A sheet still unfolding is saved whole.
  for (const animation of paper.getAnimations({ subtree: true })) animation.finish();
  return domToBlob(paper, {
    scale: Math.max(2, devicePixelRatio),
    // Whole pixels, or the paper can cover the last row only in part.
    height: paper.offsetHeight,
    // The picture ends with the paper: no transparent corners, black in some chats.
    style: { borderRadius: '0', boxShadow: 'none' },
  });
}

/**
 * Exports a sheet as an image: with the share menu on phones and tablets (from there it also
 * goes to the photos), as a download elsewhere.
 */
export async function exportPaper(paper: HTMLElement, name: string): Promise<void> {
  const file = new File([await paperImage(paper)], `${name}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      // Closed without choosing an app: nothing to do. Refused by the browser: download it.
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  // Not at once: some browsers read it after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
