export function Svg2DPatterns() {
  return (
    <defs>
      <pattern id="pat-wood" width="3" height="1.2" patternUnits="userSpaceOnUse">
        <rect width="3" height="1.2" fill="#ead6b8" />
        <line x1="0" y1="0.6" x2="3" y2="0.6" stroke="#cfa979" strokeWidth="0.04" />
        <line x1="0" y1="1.2" x2="3" y2="1.2" stroke="#cfa979" strokeWidth="0.04" />
        <line x1="1.5" y1="0" x2="1.5" y2="0.6" stroke="#cfa979" strokeWidth="0.035" />
        <line x1="0.7" y1="0.6" x2="0.7" y2="1.2" stroke="#cfa979" strokeWidth="0.035" />
      </pattern>

      <pattern id="pat-beige_tile" width="2" height="2" patternUnits="userSpaceOnUse">
        <rect width="2" height="2" fill="#f5efe6" />
        <path d="M 2 0 L 0 0 0 2" fill="none" stroke="#dfd3c3" strokeWidth="0.05" />
      </pattern>

      <pattern id="pat-gray_tile" width="1.5" height="1.5" patternUnits="userSpaceOnUse">
        <rect width="1.5" height="1.5" fill="#e5e7eb" />
        <path d="M 1.5 0 L 0 0 0 1.5" fill="none" stroke="#cbd5e1" strokeWidth="0.05" />
      </pattern>

      <pattern id="pat-blue_tile" width="1" height="1" patternUnits="userSpaceOnUse">
        <rect width="1" height="1" fill="#dbeafe" />
        <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#93c5fd" strokeWidth="0.04" />
      </pattern>

      <pattern id="pat-prayer" width="2" height="2" patternUnits="userSpaceOnUse">
        <rect width="2" height="2" fill="#dcfce7" />
        <circle cx="1" cy="1" r="0.12" fill="#86efac" opacity="0.65" />
      </pattern>

      <pattern id="pat-stone" width="2.4" height="1.6" patternUnits="userSpaceOnUse">
        <rect width="2.4" height="1.6" fill="#e7e5e4" />
        <rect x="0.1" y="0.1" width="1.05" height="0.65" rx="0.08" fill="none" stroke="#c7c2be" strokeWidth="0.04" />
        <rect x="1.25" y="0.85" width="1.05" height="0.65" rx="0.08" fill="none" stroke="#c7c2be" strokeWidth="0.04" />
      </pattern>

      <pattern id="pat-stair" width="2" height="2" patternUnits="userSpaceOnUse">
        <rect width="2" height="2" fill="#e4e4e7" />
      </pattern>

      <pattern id="pat-concrete" width="2" height="2" patternUnits="userSpaceOnUse">
        <rect width="2" height="2" fill="#d4d4d8" />
        <circle cx="0.4" cy="0.5" r="0.05" fill="#a1a1aa" />
        <circle cx="1.5" cy="1.3" r="0.05" fill="#a1a1aa" />
        <circle cx="1.1" cy="0.3" r="0.04" fill="#a1a1aa" />
      </pattern>
    </defs>
  );
}
