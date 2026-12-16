import { DesignRecord } from "@/lib/types";
import { ROOM_STYLES } from "@/lib/constants";

export function DesignThumbnail({ design }: { design: DesignRecord }) {
  const plotW = Math.max(10, Number(design.plotWidth) || 30);
  const plotL = Math.max(10, Number(design.plotLength) || 40);
  const groundFloor = design.data?.floors?.[0];
  const rooms = groundFloor?.rooms || [];

  const pad = 12;
  const viewW = 240;
  const viewH = 140;
  const scale = Math.min((viewW - pad * 2) / plotW, (viewH - pad * 2) / plotL);
  const offsetX = (viewW - plotW * scale) / 2;
  const offsetY = (viewH - plotL * scale) / 2;

  return (
    <div className="w-full h-36 rounded-xl border border-black/10 dark:border-white/10 bg-[#f3f3f0] dark:bg-[#192320] flex items-center justify-center overflow-hidden shadow-inner">
      <svg viewBox={`0 0 ${viewW} ${viewH}`} className="w-full h-full">
        <rect
          x={offsetX}
          y={offsetY}
          width={plotW * scale}
          height={plotL * scale}
          fill="#ffffff"
          stroke="#71717a"
          strokeWidth={1}
          strokeDasharray="3 2"
        />
        {rooms.map((room) => {
          const style = ROOM_STYLES[room.type] || ROOM_STYLES.bedroom;
          return (
            <rect
              key={room.id}
              x={offsetX + room.x * scale}
              y={offsetY + room.y * scale}
              width={Math.max(2, room.width * scale)}
              height={Math.max(2, room.length * scale)}
              fill={style.fill}
              stroke="#27272a"
              strokeWidth={1.2}
            />
          );
        })}
        {rooms.length === 0 && (
          <text
            x={viewW / 2}
            y={viewH / 2 + 4}
            textAnchor="middle"
            fontSize="10"
            fill="#a1a1aa"
          >
            Empty Plan ({plotW}&apos; × {plotL}&apos;)
          </text>
        )}
      </svg>
    </div>
  );
}
