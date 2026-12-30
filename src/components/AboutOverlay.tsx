import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ExternalLink, X } from 'lucide-react';
import { DATA_SOURCES } from '../data/astronomyData';

interface AboutOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function AboutOverlay({ open, onClose }: AboutOverlayProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-overlay-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#02040A]/82 p-4 sm:p-8"
          onClick={onClose}
        >
          <motion.div
            data-scroll-container="true"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-3xl overflow-y-auto border border-white/[0.15] bg-[#060B17]/97 p-7 sm:p-10 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close About ORBITAL"
              className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-sm border border-white/[0.12] text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <p className="font-sans text-[11.5px] font-medium tracking-[0.14em] text-[#93C5FD] uppercase">
              About ORBITAL
            </p>
            <h2
              id="about-overlay-title"
              className="mt-3 font-display font-medium leading-[1.1] tracking-[-0.022em] text-white pr-10"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.6rem)' }}
            >
              Wonder grounded in verified observation
            </h2>

            <p className="mt-5 font-sans text-[14.5px] leading-[1.7] text-[#C5D1E5]">
              ORBITAL is a continuous real-time 3D space exploration experience combining calm,
              cinematic visuals with reliable astronomical reference data. Every planet, moon,
              nebula, black hole, and distant spiral galaxy shares one living universe you can
              explore freely—by scrolling deeper, dragging to look around, or clicking any object.
            </p>

            <p className="mt-3 font-sans text-[13.5px] leading-[1.68] text-[#9EB0CE]">
              All scientific statistics link directly to published institutional fact sheets.
              Orbital distances and object sizes are artistically compressed so the solar system
              and deep-space regions remain navigable in a single seamless view. Planetary globes,
              Saturn&apos;s ring profile, the Sun&apos;s photosphere, and the Moon use bundled 2K–4K
              NASA and spacecraft-derived equirectangular maps (Blue/Black Marble, LRO, MESSENGER,
              Viking/MGS, Voyager/Cassini, and Solar System Scope CC BY 4.0 projections) with
              real-time physically based shading and normal relief. The Galilean moons, Titan&apos;s
              haze, spectral O–M starfield, deep-space nebulae, black hole, and spiral galaxies are
              real-time illustrative 3D visualizations.
            </p>

            <div className="mt-7 border-t border-white/[0.08] pt-5">
              <h3 className="font-sans text-[11.5px] font-semibold tracking-[0.1em] uppercase text-[#8FA2C2]">
                Authoritative scientific sources
              </h3>
              <ul className="mt-3 divide-y divide-white/[0.06]">
                {DATA_SOURCES.map((src) => (
                  <li key={src.url} className="py-3">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start justify-between gap-4"
                    >
                      <div>
                        <span className="text-[14.5px] font-medium text-white group-hover:text-[#38BDF8] transition-colors">
                          {src.name}
                        </span>
                        <p className="mt-0.5 text-[12.5px] text-[#9EB0CE]">{src.description}</p>
                      </div>
                      <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-[#7D8EAD] group-hover:text-[#38BDF8]" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-white/[0.08] pt-4 space-y-2 text-[12px] leading-relaxed text-[#7D8EAD]">
              <p>
                <span className="text-[#CBD5E1] font-medium">About astronomical colors: </span>
                Vivid cyan, turquoise, violet, and magenta nebula hues in deep-space photography
                are frequently enhanced or mapped from non-visible wavelengths (such as narrowband
                O-III, H-alpha, or infrared filters) and do not necessarily match what the unaided
                human eye would see.
              </p>
              <p>
                Independent educational project. ORBITAL is not affiliated with, sponsored by, or
                endorsed by NASA, ESA, JPL, or the Event Horizon Telescope Collaboration. All linked
                resources distinguish raw/processed telescope imagery from ORBITAL&apos;s real-time
                3D artistic visualizations.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
