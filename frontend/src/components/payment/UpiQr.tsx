import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR code drawn in the browser (no third-party QR service sees the UPI id or amount). */
export const UpiQr = ({ value, label }: { value: string; label: string }) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { width: 176, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => live && setSrc(url))
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [value]);

  return (
    <div className="w-[176px] h-[176px] bg-white rounded-lg mx-auto flex items-center justify-center">
      {src ? <img src={src} alt={label} width={176} height={176} className="rounded-lg" /> : <span className="text-xs text-neutral-500">Loading QR...</span>}
    </div>
  );
};
