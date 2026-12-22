export function HeroDecorations() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Top-right geometric diagonal slashes */}
      <svg
        className="absolute -top-10 -right-10 hidden h-[440px] w-[440px] opacity-90 md:block"
        viewBox="0 0 440 440"
        fill="none"
      >
        <polygon points="180,0 440,0 440,260" fill="#DCE8F2" fillOpacity="0.55" />
        <polygon points="270,0 440,0 440,170" fill="#0E2239" fillOpacity="0.06" />
        <polygon points="330,0 440,0 440,110" fill="#F25C19" fillOpacity="0.9" />
        <line
          x1="210"
          y1="20"
          x2="360"
          y2="170"
          stroke="#F25C19"
          strokeWidth="2"
          strokeOpacity="0.45"
        />
      </svg>
      {/* Bottom-left faint topographic contour lines */}
      <svg
        className="absolute -bottom-16 -left-16 h-[380px] w-[380px] opacity-40"
        viewBox="0 0 380 380"
        fill="none"
      >
        <path
          d="M-20 260C50 220 110 290 180 240C250 190 300 240 360 190"
          stroke="#DCE8F2"
          strokeWidth="2"
        />
        <path
          d="M-20 295C60 255 120 325 190 275C260 225 310 275 370 225"
          stroke="#DCE8F2"
          strokeWidth="2"
        />
        <path
          d="M-20 330C70 290 130 360 200 310C270 260 320 310 380 260"
          stroke="#DCE8F2"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
