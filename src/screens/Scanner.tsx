import { useEffect, useRef, useState } from 'preact/hooks';

declare global {
  interface Window { BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (src: CanvasImageSource) => Promise<{ rawValue: string; format: string }[]> } }
}

export const scannerSupported = () => typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

/** Leitor de código de barras / QR pela câmera (BarcodeDetector nativo: Android/Chrome). */
export function Scanner({ onCode, formats = ['ean_13', 'ean_8', 'upc_a', 'qr_code'] }: { onCode: (code: string, format: string) => void; formats?: string[] }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!scannerSupported()) { setErr('Este navegador não lê códigos pela câmera. Digite o código ou use o Chrome no Android.'); return; }
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const det = new window.BarcodeDetector!({ formats });
        const tick = async () => {
          if (stop || !video.current) return;
          try {
            const found = await det.detect(video.current);
            if (found[0]) { stop = true; onCode(found[0].rawValue, found[0].format); return; }
          } catch { /* quadro ainda não pronto */ }
          setTimeout(tick, 250);
        };
        tick();
      } catch {
        setErr('Não foi possível abrir a câmera. Verifique a permissão do navegador.');
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return err ? <div class="banner info">{err}</div> : <video ref={video} class="scanner" playsInline muted />;
}
