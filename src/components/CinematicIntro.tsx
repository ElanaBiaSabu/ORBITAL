import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface CinematicIntroProps {
  active: boolean;
  onPhaseChange: (phase: number) => void;
  onComplete: () => void;
}

// 7-scene cinematic opening sequence synced directly with the live 3D universe:
// 1: Almost complete darkness
// 2: Distant stars appear
// 3: Faint nebula & light rays begin glowing
// 4: Huge 3D ringed planet emerges from darkness
// 5: ORBITAL logo appears elegantly
// 6: Headline appears ("Somewhere, beyond everything we know.")
// 7: Visitor can select BEGIN EXPLORING
const SCENE_TIMINGS = [
  { phase: 1, at: 0, label: 'Deep void' },
  { phase: 2, at: 950, label: 'First starlight' },
  { phase: 3, at: 2150, label: 'Nebula awakening' },
  { phase: 4, at: 3500, label: 'Planetary emergence' },
  { phase: 5, at: 5000, label: 'ORBITAL' },
  { phase: 6, at: 6300, label: 'Headline' },
  { phase: 7, at: 7600, label: 'Ready' },
];

export function CinematicIntro({ active, onPhaseChange, onComplete }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState(1);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      onPhaseChange(7);
      onComplete();
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    setPhase(1);
    onPhaseChange(1);

    const timers = SCENE_TIMINGS.slice(1).map((step) =>
      window.setTimeout(() => {
        setPhase(step.phase);
        onPhaseChange(step.phase);
      }, step.at)
    );

    return () => {
      document.body.style.overflow = prevOverflow;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [active, prefersReducedMotion, onPhaseChange, onComplete]);

  // Veil darkness fades sequentially to let the real 3D stars, nebula, rays & planet emerge
  const veilOpacity =
    phase === 1 ? 0.96 : phase === 2 ? 0.72 : phase === 3 ? 0.36 : 0.0;

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="ORBITAL cinematic introduction"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center"
        >
          {/* Controlled darkness veil directly revealing the live 3D WebGL universe underneath */}
          <motion.div
            aria-hidden="true"
            animate={{ opacity: veilOpacity }}
            transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 bg-[#020409]"
          />

          {/* Subtle cinematic left-edge scrim once planet emerges */}
          <motion.div
            aria-hidden="true"
            animate={{ opacity: phase >= 4 ? 0.52 : 0 }}
            transition={{ duration: 1.4 }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(2,4,9,0.58) 0%, rgba(2,4,9,0.18) 65%, rgba(2,4,9,0.68) 100%)',
            }}
          />

          {/* Center poetic reveal */}
          <div className="relative z-10 flex w-full max-w-[820px] flex-col items-center px-2">
            <AnimatePresence>
              {phase >= 5 && (
                <motion.p
                  initial={{ opacity: 0, letterSpacing: '0.28em', y: 10 }}
                  animate={{ opacity: 1, letterSpacing: '0.2em', y: 0 }}
                  transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display text-[14px] md:text-[15.5px] font-semibold text-[#E0F2FE] uppercase"
                >
                  ORBITAL
                </motion.p>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {phase >= 6 && (
                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-6 font-display font-medium text-white leading-[1.08] tracking-[-0.025em] [text-shadow:0_4px_24px_rgba(4,7,14,0.85)]"
                  style={{ fontSize: 'clamp(2.15rem, 4.8vw, 4.15rem)' }}
                >
                  Somewhere, beyond everything we know.
                </motion.h1>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {phase >= 7 && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-10 flex flex-col items-center gap-4"
                >
                  <button
                    type="button"
                    onClick={onComplete}
                    className="inline-flex items-center justify-center rounded-sm bg-[#38BDF8] px-8 py-3.5 font-sans text-[14px] font-semibold tracking-[0.02em] text-[#04070E] transition-colors hover:bg-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
                  >
                    Begin exploring
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Persistent minimal Skip Intro button */}
          <button
            type="button"
            onClick={onComplete}
            className="absolute right-6 top-6 md:right-10 md:top-8 z-20 px-3 py-2 font-sans text-[12px] font-medium tracking-[0.06em] uppercase text-[#9EB0CE] transition-colors hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
          >
            Skip intro
          </button>

          {/* Subtle scene progression hairline bar */}
          <div
            aria-hidden="true"
            className="absolute left-6 right-40 md:left-10 md:right-48 bottom-9 h-px bg-white/[0.12] overflow-hidden"
          >
            <motion.div
              animate={{ scaleX: phase / 7 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full origin-left bg-[#38BDF8]/70"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
