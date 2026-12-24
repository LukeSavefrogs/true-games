import { t } from '@lingui/core/macro';
import { Download, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog } from '../../components/Dialog';
import { Button } from '../../components/ui/Button';
import { canShareImage, shareImage } from './storyImage';

/** The image of a story, to download or share. `image` is still being made at first. */
export function StoryImageDialog({ image, onClose }: { image: Promise<File>; onClose: () => void }) {
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The share menu can take a moment to open, and refuses a second tap.
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let url: string | undefined;
    let closed = false;
    image.then(
      (file) => {
        if (closed) return;
        url = URL.createObjectURL(file);
        setMade({ file, url });
      },
      () => !closed && setError(t`Image not created, try again`),
    );
    return () => {
      closed = true;
      // Not at once: a download just started may still read it.
      if (url) setTimeout(URL.revokeObjectURL, 60_000, url);
    };
  }, [image]);

  const share = made && canShareImage(made.file);
  return (
    <Dialog title={t`Export as image`} onClose={onClose}>
      {made ? (
        <>
          <img className="ps-image" src={made.url} alt={t`The sheet with the story`} />
          <div className="ps-image-actions">
            <a className={`btn${share ? '' : ' primary'}`} href={made.url} download={made.file.name}>
              <Download size={18} /> {t`Download`}
            </a>
            {share && (
              <Button
                className="btn primary"
                disabled={sharing}
                focusableWhenDisabled
                onClick={() => {
                  setError(null);
                  setSharing(true);
                  shareImage(made.file)
                    .catch(() => setError(t`Image not shared: download it instead`))
                    .finally(() => setSharing(false));
                }}
              >
                <Share2 size={18} /> {t`Share`}
              </Button>
            )}
          </div>
        </>
      ) : (
        !error && (
          <p className="hint center" role="status">
            {t`Loading…`}
          </p>
        )
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
