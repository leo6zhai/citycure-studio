import React, { useState, useRef } from "react";
import { MoveHorizontal } from "lucide-react";

interface Props {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  className?: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "改造前 Before",
  afterLabel = "改造后 After",
  className = "",
}: Props) {
  const [percent, setPercent] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const next = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setPercent(next);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        draggingRef.current = true;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      className={`relative select-none overflow-hidden rounded-xl bg-stone-900 cursor-ew-resize touch-none ${className}`}
    >
      {/* After Image (base layer) */}
      <img
        src={afterUrl}
        alt={afterLabel}
        draggable={false}
        className="w-full h-full object-contain block max-h-[520px]"
      />

      {/* Before Image (clipped layer) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
      >
        <img
          src={beforeUrl}
          alt={beforeLabel}
          draggable={false}
          className="w-full h-full object-contain block max-h-[520px]"
        />
      </div>

      {/* Labels */}
      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-stone-950/70 backdrop-blur text-white text-[11px] font-semibold pointer-events-none">
        {beforeLabel}
      </span>
      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-teal-600/85 backdrop-blur text-white text-[11px] font-semibold pointer-events-none">
        {afterLabel}
      </span>

      {/* Divider Handle */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)] pointer-events-none"
        style={{ left: `${percent}%` }}
      >
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-stone-800 shadow-lg border border-stone-200 flex items-center justify-center">
          <MoveHorizontal size={16} />
        </div>
      </div>
    </div>
  );
}
