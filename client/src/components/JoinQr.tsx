import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

/** QR code per entrare in una stanza dal telefono. */
export function JoinQr({ url, className = '' }: { url: string; className?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then(setSvg)
      .catch(() => setSvg(''));
  }, [url]);
  // L'SVG è generato localmente dalla libreria a partire dal nostro URL.
  return <div className={`qr ${className}`} aria-label={`QR code per ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
