export function Logo() {
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <svg
        className="h-8 w-10 shrink-0"
        viewBox="0 0 64 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Deep Navy Binoculars Silhouette */}
        <path
          className="mh-logo-binoculars"
          d="M12 10C12 6.686 14.686 4 18 4H24C26.761 4 29 6.239 29 9V13H35V9C35 6.239 37.239 4 40 4H46C49.314 4 52 6.686 52 10L57 24C58.657 31.18 53.208 39 45.8 39C40.1 39 35.4 34.7 34.8 29H29.2C28.6 34.7 23.9 39 18.2 39C10.792 39 5.343 31.18 7 24L12 10Z"
          fill="#0E2239"
        />
        {/* Left Flame Orange Lens */}
        <circle cx="18.5" cy="26.5" r="9.2" fill="#F25C19" />
        <path
          d="M12.2 31.2L18.5 24.5L24.8 31.2C23.1 33.1 20.9 34.3 18.5 34.3C16.1 34.3 13.9 33.1 12.2 31.2Z"
          fill="#FFFFFF"
        />
        {/* Right Flame Orange Lens */}
        <circle cx="45.5" cy="26.5" r="9.2" fill="#F25C19" />
        <path
          d="M39.2 31.2L45.5 24.5L51.8 31.2C50.1 33.1 47.9 34.3 45.5 34.3C43.1 34.3 40.9 33.1 39.2 31.2Z"
          fill="#FFFFFF"
        />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight text-[#0E2239] dark:text-[#f1f5f9]">
        Mile<span className="text-[#F25C19]">Hunt</span>
      </span>
    </span>
  );
}
