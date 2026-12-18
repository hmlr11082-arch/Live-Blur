import React, { useRef } from 'react';
import { Move, Scaling } from 'lucide-react';
import { SpoilerRect } from '../types/studio';

interface SpoilerMaskOverlayProps {
  rect: SpoilerRect;
  blurPx: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onChangeRect: (next: SpoilerRect) => void;
}

export function SpoilerMaskOverlay({
  rect,
  blurPx,
  containerRef,
  onChangeRect,
}: SpoilerMaskOverlayProps) {
  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    initialRect: SpoilerRect;
  } | null>(null);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLElement>,
    mode: 'move' | 'resize',
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initialRect: { ...rect },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    const container = containerRef.current;
    if (!state || !container) return;

    const bounds = container.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;

    const dxPct = ((e.clientX - state.startX) / bounds.width) * 100;
    const dyPct = ((e.clientY - state.startY) / bounds.height) * 100;

    if (state.mode === 'move') {
      const nextX = Math.max(0, Math.min(100 - state.initialRect.wPct, state.initialRect.xPct + dxPct));
      const nextY = Math.max(0, Math.min(100 - state.initialRect.hPct, state.initialRect.yPct + dyPct));
      onChangeRect({
        ...state.initialRect,
        xPct: Number(nextX.toFixed(2)),
        yPct: Number(nextY.toFixed(2)),
      });
    } else {
      const nextW = Math.max(12, Math.min(100 - state.initialRect.xPct, state.initialRect.wPct + dxPct));
      const nextH = Math.max(8, Math.min(100 - state.initialRect.yPct, state.initialRect.hPct + dyPct));
      onChangeRect({
        ...state.initialRect,
        wPct: Number(nextW.toFixed(2)),
        hPct: Number(nextH.toFixed(2)),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStateRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
      dragStateRef.current = null;
    }
  };

  return (
    <div
      role="region"
      aria-label="แถบเบลอเฉพาะจุด"
      style={{
        left: `${rect.xPct}%`,
        top: `${rect.yPct}%`,
        width: `${rect.wPct}%`,
        height: `${rect.hPct}%`,
        backdropFilter: `blur(${blurPx}px)`,
        WebkitBackdropFilter: `blur(${blurPx}px)`,
      }}
      onPointerDown={(e) => handlePointerDown(e, 'move')}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="absolute z-20 cursor-move select-none rounded-lg border border-blue-400/70 bg-zinc-950/25 shadow-lg touch-none group"
    >
      <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-medium text-white/90 bg-zinc-950/60 rounded-t-md pointer-events-none">
        <span className="inline-flex items-center gap-1.5">
          <Move className="h-3 w-3 text-blue-400" aria-hidden="true" />
          <span>แถบซ่อนเฉพาะจุด ({blurPx}px)</span>
        </span>
        <span className="font-mono text-[10px] text-zinc-300 tabular-nums">
          {Math.round(rect.wPct)}% × {Math.round(rect.hPct)}%
        </span>
      </div>

      <button
        type="button"
        aria-label="ปรับขนาดแถบเบลอเฉพาะจุด"
        onPointerDown={(e) => handlePointerDown(e, 'resize')}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute bottom-1 right-1 h-7 w-7 rounded bg-zinc-950/75 hover:bg-blue-600 text-zinc-200 flex items-center justify-center cursor-nwse-resize touch-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
      >
        <Scaling className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
