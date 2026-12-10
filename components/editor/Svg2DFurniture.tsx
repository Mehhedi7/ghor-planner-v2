import { FurnitureItem } from "@/lib/types";

export function Svg2DFurniture({
  item,
  colored,
}: {
  item: FurnitureItem;
  colored: boolean;
}) {
  const { width: w, length: l, type } = item;
  const stroke = "#27272a";
  const sw = 0.06;

  if (type === "bed_single" || type === "bed_double") {
    const isDouble = type === "bed_double" || w >= 4.8;
    const pillowW = isDouble ? w * 0.36 : w * 0.65;
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.18} fill={colored ? "#8b5a2b" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={0} y={0} width={w} height={Math.min(0.45, l * 0.08)} fill={colored ? "#6f451d" : "#e4e4e7"} stroke={stroke} strokeWidth={sw} />
        <rect x={0.15} y={0.35} width={Math.max(0.5, w - 0.3)} height={Math.max(0.5, l - 0.5)} rx={0.1} fill="#f8fafc" stroke={stroke} strokeWidth={sw * 0.8} />
        <rect x={0.15} y={l * 0.42} width={Math.max(0.5, w - 0.3)} height={Math.max(0.3, l * 0.52)} rx={0.08} fill={colored ? (isDouble ? "#cbd5e1" : "#bfdbfe") : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.7} />
        {isDouble ? (
          <>
            <rect x={w * 0.1} y={0.5} width={pillowW} height={Math.min(1.0, l * 0.16)} rx={0.15} fill="#ffffff" stroke={stroke} strokeWidth={sw * 0.7} />
            <rect x={w * 0.54} y={0.5} width={pillowW} height={Math.min(1.0, l * 0.16)} rx={0.15} fill="#ffffff" stroke={stroke} strokeWidth={sw * 0.7} />
          </>
        ) : (
          <rect x={(w - pillowW) / 2} y={0.5} width={pillowW} height={Math.min(1.0, l * 0.16)} rx={0.15} fill="#ffffff" stroke={stroke} strokeWidth={sw * 0.7} />
        )}
      </g>
    );
  }

  if (type === "sofa") {
    const armW = Math.min(0.55, w * 0.12);
    const backH = Math.min(0.65, l * 0.24);
    const cushions = Math.max(2, Math.round(w / 2.1));
    const seatW = (w - armW * 2) / cushions;
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.2} fill={colored ? "#78716c" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={0} y={0} width={w} height={backH} rx={0.12} fill={colored ? "#57534e" : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.8} />
        <rect x={0} y={0} width={armW} height={l} rx={0.12} fill={colored ? "#57534e" : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.8} />
        <rect x={w - armW} y={0} width={armW} height={l} rx={0.12} fill={colored ? "#57534e" : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.8} />
        {Array.from({ length: cushions }, (_, i) => (
          <rect key={i} x={armW + i * seatW + 0.05} y={backH + 0.05} width={Math.max(0.2, seatW - 0.1)} height={Math.max(0.3, l - backH - 0.12)} rx={0.1} fill={colored ? "#d6d3d1" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.65} />
        ))}
      </g>
    );
  }

  if (type === "dining_table") {
    const chairsX = Math.max(1, Math.floor(w / 2.2));
    const chairSize = Math.min(1.05, w / (chairsX * 1.6));
    return (
      <g>
        {Array.from({ length: chairsX }, (_, i) => {
          const cx = ((i + 0.5) / chairsX) * w - chairSize / 2;
          return (
            <g key={`c_${i}`}>
              <rect x={cx} y={-chairSize * 0.85} width={chairSize} height={chairSize * 0.75} rx={0.12} fill={colored ? "#b45309" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.8} />
              <rect x={cx} y={l + chairSize * 0.1} width={chairSize} height={chairSize * 0.75} rx={0.12} fill={colored ? "#b45309" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.8} />
            </g>
          );
        })}
        <rect x={-chairSize * 0.85} y={l / 2 - chairSize / 2} width={chairSize * 0.75} height={chairSize} rx={0.12} fill={colored ? "#b45309" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.8} />
        <rect x={w + chairSize * 0.1} y={l / 2 - chairSize / 2} width={chairSize * 0.75} height={chairSize} rx={0.12} fill={colored ? "#b45309" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.8} />
        <rect x={0} y={0} width={w} height={l} rx={0.2} fill={colored ? "#92400e" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
      </g>
    );
  }

  if (type === "wardrobe") {
    const doors = Math.max(2, Math.round(w / 1.8));
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.08} fill={colored ? "#a16207" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        {Array.from({ length: doors - 1 }, (_, i) => {
          const lx = ((i + 1) / doors) * w;
          return <line key={i} x1={lx} y1={0} x2={lx} y2={l} stroke={stroke} strokeWidth={sw * 0.8} />;
        })}
        {Array.from({ length: doors }, (_, i) => {
          const hx = ((i + 0.5) / doors) * w;
          return <circle key={`h_${i}`} cx={hx} cy={l * 0.82} r={0.09} fill={colored ? "#fef08a" : stroke} />;
        })}
      </g>
    );
  }

  if (type === "kitchen_counter") {
    const burnerX = w * 0.25;
    const sinkX = w * 0.72;
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.08} fill={colored ? "#cbd5e1" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={Math.max(0.2, burnerX - l * 0.4)} y={l * 0.12} width={Math.min(w * 0.4, l * 0.85)} height={l * 0.76} rx={0.08} fill={colored ? "#3f3f46" : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.7} />
        {[0.32, 0.68].map((bx) =>
          [0.32, 0.68].map((by) => (
            <circle key={`${bx}_${by}`} cx={Math.max(0.2, burnerX - l * 0.4) + Math.min(w * 0.4, l * 0.85) * bx} cy={l * 0.12 + l * 0.76 * by} r={Math.min(0.18, l * 0.11)} fill={colored ? "#94a3b8" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.5} />
          ))
        )}
        <rect x={Math.min(w - l * 0.7, sinkX - l * 0.35)} y={l * 0.16} width={Math.min(w * 0.35, l * 0.7)} height={l * 0.68} rx={0.12} fill={colored ? "#e2e8f0" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.7} />
        <circle cx={Math.min(w - l * 0.7, sinkX - l * 0.35) + Math.min(w * 0.35, l * 0.7) / 2} cy={l * 0.5} r={0.08} fill={stroke} />
      </g>
    );
  }

  if (type === "sink") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.2} fill="#f8fafc" stroke={stroke} strokeWidth={sw} />
        <ellipse cx={w / 2} cy={l * 0.55} rx={w * 0.36} ry={l * 0.3} fill={colored ? "#e0f2fe" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.75} />
        <circle cx={w / 2} cy={l * 0.18} r={0.08} fill={stroke} />
      </g>
    );
  }

  if (type === "commode") {
    return (
      <g>
        <rect x={w * 0.1} y={0} width={w * 0.8} height={l * 0.28} rx={0.1} fill="#f8fafc" stroke={stroke} strokeWidth={sw} />
        <ellipse cx={w / 2} cy={l * 0.64} rx={w * 0.38} ry={l * 0.34} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
        <ellipse cx={w / 2} cy={l * 0.66} rx={w * 0.24} ry={l * 0.22} fill={colored ? "#e0f2fe" : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.6} />
      </g>
    );
  }

  if (type === "coffee_table") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.25} fill={colored ? "#b45309" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={0.18} y={0.18} width={Math.max(0.4, w - 0.36)} height={Math.max(0.4, l - 0.36)} rx={0.12} fill={colored ? "#d97706" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.6} />
      </g>
    );
  }

  if (type === "tv_unit") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.08} fill={colored ? "#57534e" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={w * 0.12} y={l * 0.28} width={w * 0.76} height={Math.max(0.18, l * 0.22)} rx={0.06} fill={colored ? "#18181b" : "#e4e4e7"} stroke={stroke} strokeWidth={sw * 0.6} />
      </g>
    );
  }

  if (type === "fridge") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.15} fill={colored ? "#e2e8f0" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <line x1={0.1} y1={l * 0.85} x2={w - 0.1} y2={l * 0.85} stroke={stroke} strokeWidth={sw * 0.7} />
        <rect x={w * 0.72} y={l * 0.88} width={w * 0.18} height={0.08} fill={stroke} />
      </g>
    );
  }

  if (type === "shower") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.12} fill={colored ? "#e0f2fe" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <line x1={0.15} y1={0.15} x2={w - 0.15} y2={l - 0.15} stroke="#94a3b8" strokeWidth={sw * 0.5} strokeDasharray="0.2 0.15" />
        <line x1={w - 0.15} y1={0.15} x2={0.15} y2={l - 0.15} stroke="#94a3b8" strokeWidth={sw * 0.5} strokeDasharray="0.2 0.15" />
        <circle cx={w / 2} cy={l / 2} r={Math.min(0.24, w * 0.1)} fill={colored ? "#64748b" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.7} />
      </g>
    );
  }

  if (type === "ceiling_fan") {
    const cx = w / 2;
    const cy = l / 2;
    const r = Math.min(w, l) * 0.44;
    return (
      <g opacity={0.8}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#94a3b8" strokeWidth={sw * 0.45} strokeDasharray="0.25 0.2" />
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={colored ? "#a16207" : stroke} strokeWidth={sw * 1.4} strokeLinecap="round" />
        <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke={colored ? "#a16207" : stroke} strokeWidth={sw * 1.4} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={Math.max(0.18, r * 0.18)} fill={colored ? "#f8fafc" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.8} />
      </g>
    );
  }

  if (type === "split_ac") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.12} fill="#f8fafc" stroke={stroke} strokeWidth={sw} />
        <line x1={0.2} y1={l * 0.65} x2={w - 0.2} y2={l * 0.65} stroke="#94a3b8" strokeWidth={sw * 0.7} />
      </g>
    );
  }

  if (type === "shoe_rack" || type === "book_rack") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.08} fill={colored ? (type === "shoe_rack" ? "#92400e" : "#78350f") : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <line x1={0.1} y1={l * 0.35} x2={w - 0.1} y2={l * 0.35} stroke={colored ? "#fef3c7" : stroke} strokeWidth={sw * 0.5} />
        <line x1={0.1} y1={l * 0.68} x2={w - 0.1} y2={l * 0.68} stroke={colored ? "#fef3c7" : stroke} strokeWidth={sw * 0.5} />
      </g>
    );
  }

  if (type === "prayer_mat") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.1} fill={colored ? "#15803d" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={w * 0.14} y={l * 0.12} width={w * 0.72} height={l * 0.76} rx={0.08} fill="none" stroke={colored ? "#bbf7d0" : stroke} strokeWidth={sw * 0.7} />
        <path d={`M ${w * 0.25} ${l * 0.35} Q ${w * 0.5} ${l * 0.16} ${w * 0.75} ${l * 0.35}`} fill="none" stroke={colored ? "#bbf7d0" : stroke} strokeWidth={sw * 0.7} />
      </g>
    );
  }

  if (type === "car") {
    return (
      <g>
        <rect x={0} y={0} width={w} height={l} rx={0.7} fill={colored ? "#94a3b8" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
        <rect x={w * 0.14} y={l * 0.22} width={w * 0.72} height={l * 0.52} rx={0.35} fill={colored ? "#334155" : "#f4f4f5"} stroke={stroke} strokeWidth={sw * 0.7} />
        <rect x={w * 0.18} y={l * 0.34} width={w * 0.64} height={l * 0.26} rx={0.2} fill={colored ? "#cbd5e1" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.6} />
      </g>
    );
  }

  return (
    <g>
      <rect x={0} y={0} width={w} height={l} rx={0.1} fill={colored ? "#b45309" : "#ffffff"} stroke={stroke} strokeWidth={sw} />
      <rect x={w * 0.32} y={l + 0.15} width={Math.min(1.4, w * 0.36)} height={Math.min(1.1, l * 0.55)} rx={0.15} fill={colored ? "#57534e" : "#ffffff"} stroke={stroke} strokeWidth={sw * 0.8} />
    </g>
  );
}
