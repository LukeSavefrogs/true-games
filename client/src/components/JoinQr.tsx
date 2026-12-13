import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { t } from '../i18n';

/** QR code to join a room from a phone. */
export function JoinQr({ url, className = '' }: { url: string; className?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then(setSvg)
      .catch(() => setSvg(''));
  }, [url]);
  // The SVG is generated locally by the library from our URL.
  return <div className={`qr ${className}`} aria-label={t('QR code per {url}', { url })} dangerouslySetInnerHTML={{ __html: svg }} />;
}
