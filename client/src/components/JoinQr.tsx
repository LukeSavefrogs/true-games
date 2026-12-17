import { t } from '@lingui/core/macro';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

/** QR code to join a room from a phone. */
export function JoinQr({ url, className = '' }: { url: string; className?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then(setSvg)
      .catch(() => setSvg(''));
  }, [url]);
  // The SVG is generated locally by the library from our URL.
  return (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: our own QR code SVG, not user input
    <div className={`qr ${className}`} aria-label={t`QR code per ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
