import { Compass, RotateCcw, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { UniverseRegionInfo } from './Universe3D';

interface JourneyHudProps {
  region: UniverseRegionInfo;
  hasSelection: boolean;
  canGoBack: boolean;
  onSeekProgress: (t: number) => void;
  onZoom: (delta: number) => void;
  onGoBack: () => void;
  onReset: () => void;
}

const WAYPOINTS = [
  { t: 0.0, label: 'Galaxy' },
  { t: 0.24, label: 'Nebulae' },
  { t: 0.44, label: 'Solar System' },
  { t: 0.64, label: 'Earth & Moon' },
  { t: 0.84, label: 'Outer Giants' },
  { t: 1.0, label: 'Black Hole' },
];

export function JourneyHud({
  region,
  hasSelection,
  canGoBack,
  onSeekProgress,
  onZoom,
  onGoBack,
  onReset,
}: JourneyHudProps) {
  return (
    <div className="pointer-events-none fixed left-5 bottom-5 md:left-10 md:bottom-7 z-30 flex flex-col gap-3 max-w-[calc(100vw-11rem)]">
      {/* Subtle location readout */}
      <div className="flex items-center gap-2.5 font-sans text-[12px] tracking-[0.02em] text-[#DCEBFF] [text-shadow:0_2px_10px_rgba(4,7,14,0.95)]">
        <Compass className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
        <span className="truncate font-medium">
          {hasSelection ? 'Object Inspection · Orbiting' : region.label}
        </span>
      </div>

      {/* Hairline clickable cosmic journey track */}
      <div className="pointer-events-auto flex items-center gap-3">
        <div
          role="group"
          aria-label="Universe travel waypoints"
          className="hidden sm:flex items-center gap-1.5"
        >
          <div className="relative flex h-5 w-52 items-center">
            <div className="h-px w-full bg-white/20" />
            <div
              className="absolute left-0 h-px bg-[#38BDF8] transition-all duration-150"
              style={{ width: `${Math.round(region.progress * 100)}%` }}
            />
            {WAYPOINTS.map((wp) => {
              const near =
                Math.abs(region.progress - wp.t) < 0.085 &&
                !hasSelection &&
                region.mode === 'journey';
              return (
                <button
                  key={wp.label}
                  type="button"
                  title={wp.label}
                  aria-label={`Travel to ${wp.label}`}
                  onClick={() => onSeekProgress(wp.t)}
                  style={{ left: `${wp.t * 100}%` }}
                  className={`absolute -translate-x-1/2 rounded-full transition-all cursor-pointer ${
                    near
                      ? 'h-2.5 w-2.5 bg-[#38BDF8] ring-4 ring-[#38BDF8]/25'
                      : 'h-1.5 w-1.5 bg-white/55 hover:bg-white hover:scale-125'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Minimal tactile camera controls */}
        <div className="inline-flex items-center rounded-sm border border-white/[0.14] bg-[#04070E]/82">
          <button
            type="button"
            aria-label="Return to previous camera view"
            title="Previous view (Alt+Left)"
            disabled={!canGoBack}
            onClick={onGoBack}
            className={`p-2 transition-colors ${
              canGoBack
                ? 'text-[#CBD5E1] hover:text-[#38BDF8] cursor-pointer'
                : 'text-white/25 cursor-not-allowed'
            }`}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom closer"
            onClick={() => onZoom(-1.8)}
            className="border-l border-white/[0.1] p-2 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom farther"
            onClick={() => onZoom(1.8)}
            className="border-l border-white/[0.1] p-2 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Return to grand galaxy view"
            title="Return to opening galaxy view"
            onClick={onReset}
            className="border-l border-white/[0.1] p-2 text-[#CBD5E1] hover:text-[#38BDF8] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="hidden lg:inline text-[11px] text-[#9EB0CE]/85 [text-shadow:0_2px_8px_rgba(4,7,14,0.95)] whitespace-nowrap">
          {hasSelection
            ? 'Drag to orbit · Scroll to zoom · Back to return'
            : 'Drag to orbit · Scroll to zoom · WASD to fly · Click any object'}
        </span>
      </div>
    </div>
  );
}
