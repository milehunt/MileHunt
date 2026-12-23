import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ImageLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
}

export function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${alt} photo preview`}
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0F172A]/80 p-4 backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo preview"
        className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white text-[#0F172A] shadow-lg hover:bg-slate-100"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={src}
        alt={alt}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[88dvh] max-w-[min(92vw,1100px)] rounded-2xl bg-white object-contain shadow-2xl"
      />
    </div>,
    document.body
  );
}
