import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface FloatingNavProps {
  onJumpRegion: (t: number) => void;
  onFocusEarth: () => void;
  onOpenAbout: () => void;
  onReplayIntro: () => void;
  regionProgress: number;
  selectedId?: string | null;
}

const DEEP_SPACE_IDS = new Set([
  'orion-nebula',
  'carina-nebula',
  'pleiades',
  'sagittarius-a-star',
]);
const SOLAR_SYSTEM_IDS = new Set([
  'sun',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
]);

export function FloatingNav({
  onJumpRegion,
  onFocusEarth,
  onOpenAbout,
  onReplayIntro,
  regionProgress,
  selectedId = null,
}: FloatingNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isGalaxyActive = selectedId === 'spiral-galaxy' || (!selectedId && regionProgress < 0.28);
  const isSolarActive =
    (selectedId !== null && SOLAR_SYSTEM_IDS.has(selectedId)) ||
    (!selectedId && regionProgress >= 0.28 && regionProgress < 0.58);
  const isEarthActive =
    selectedId === 'earth' ||
    selectedId === 'moon' ||
    (!selectedId && regionProgress >= 0.58 && regionProgress < 0.74);
  const isDeepSpaceActive =
    (selectedId !== null && DEEP_SPACE_IDS.has(selectedId)) ||
    (!selectedId && regionProgress >= 0.74);

  const items = [
    { label: 'Galaxy', active: isGalaxyActive, action: () => onJumpRegion(0) },
    { label: 'Solar System', active: isSolarActive, action: () => onJumpRegion(0.42) },
    { label: 'Earth', active: isEarthActive, action: onFocusEarth },
    { label: 'Deep Space', active: isDeepSpaceActive, action: () => onJumpRegion(0.98) },
    { label: 'About', active: false, action: onOpenAbout },
  ];

  const handleNav = (fn: () => void) => {
    setMobileOpen(false);
    fn();
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-6 md:px-10">
        {/* Wordmark */}
        <button
          type="button"
          onClick={() => onJumpRegion(0)}
          className="pointer-events-auto font-display text-[15.5px] font-semibold tracking-[0.2em] text-white uppercase cursor-pointer whitespace-nowrap [text-shadow:0_2px_12px_rgba(4,7,14,0.9)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
        >
          ORBITAL
        </button>

        {/* Minimal floating text navigation (desktop) */}
        <nav aria-label="Universe navigation" className="pointer-events-auto hidden md:flex items-center gap-7">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={it.action}
              className={`relative py-1 font-sans text-[13px] font-medium tracking-[0.015em] transition-colors cursor-pointer whitespace-nowrap [text-shadow:0_2px_10px_rgba(4,7,14,0.95)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8] ${
                it.active ? 'text-white' : 'text-[#C2D1E8]/85 hover:text-white'
              }`}
            >
              {it.label}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 -bottom-0.5 h-px bg-[#38BDF8] transition-transform duration-200 origin-left ${
                  it.active ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          ))}
        </nav>

        {/* Right micro action + mobile trigger */}
        <div className="pointer-events-auto flex items-center gap-4">
          <button
            type="button"
            onClick={onReplayIntro}
            className="hidden sm:inline font-sans text-[12.5px] font-medium tracking-[0.01em] text-[#B8C7DE]/85 hover:text-white underline underline-offset-4 decoration-white/25 hover:decoration-[#38BDF8] transition-colors cursor-pointer whitespace-nowrap [text-shadow:0_2px_10px_rgba(4,7,14,0.95)]"
          >
            Replay intro
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-sm bg-[#04070E]/75 border border-white/15 text-white cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            aria-label="Mobile universe navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto md:hidden mx-4 mt-1 border border-white/[0.12] bg-[#04070E]/95 px-5 py-4 shadow-2xl"
          >
            <div className="flex flex-col divide-y divide-white/[0.08]">
              {items.map((it) => (
                <button
                  key={it.label}
                  type="button"
                  onClick={() => handleNav(it.action)}
                  className="py-3 text-left text-[15px] font-medium text-[#DCE5F4] hover:text-[#38BDF8] cursor-pointer"
                >
                  {it.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNav(onReplayIntro)}
                className="py-3 text-left text-[14px] text-[#93C5FD] cursor-pointer"
              >
                Replay intro
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
