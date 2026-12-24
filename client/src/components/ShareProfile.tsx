import { ph, t } from '@lingui/core/macro';
import { Check, Share2 } from 'lucide-react';
import { useState } from 'react';
import { profilePath } from '../net/profile';
import { shareLink } from '../net/share';
import { Button } from './ui/Button';

/** Icon on a profile's cover: shares the link to the player's public page, or copies it where sharing isn't available. */
export function ShareProfile({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = location.origin + profilePath(username);
    if (!(await shareLink(url, t`Il profilo di ${ph({ name: username })}`))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Button
        className="profile-share"
        title={copied ? undefined : t`Condividi profilo`}
        aria-label={copied ? t`Link copiato` : t`Condividi profilo`}
        onClick={() => void share()}
      >
        {copied ? (
          <>
            <Check size={18} /> {t`Link copiato`}
          </>
        ) : (
          <Share2 size={18} />
        )}
      </Button>
      {/* Always there, so screen readers announce the text when it appears. */}
      <span className="sr-only" role="status">
        {copied && t`Link copiato`}
      </span>
    </>
  );
}
