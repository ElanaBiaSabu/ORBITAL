import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ExternalLink, X } from 'lucide-react';
import type { CelestialDossierItem } from '../data/astronomyData';

interface CelestialDossierProps {
  item: CelestialDossierItem | null;
  onClose: () => void;
  onNavigate: (dir: 'prev' | 'next') => void;
}

export function CelestialDossier({ item, onClose, onNavigate }: CelestialDossierProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onNavigate('next');
      else if (e.key === 'ArrowLeft') onNavigate('prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose, onNavigate]);

  return (
    <AnimatePresence>
      {item && (
        <motion.aside
          key={item.id}
          role="dialog"
          aria-modal="false"
          aria-label={`${item.name} scientific dossier`}
          data-scroll-container="true"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 32 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="fixed right-4 top-20 bottom-20 md:right-8 md:top-20 md:bottom-20 z-50 flex w-[calc(100%-2rem)] sm:w-[400px] flex-col overflow-y-auto border border-white/[0.14] bg-[#060B17]/95 shadow-2xl"
        >
          {/* Sticky top controls */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#060B17]/98 px-5 py-3.5">
            <span className="font-sans text-[11px] font-medium tracking-[0.08em] uppercase text-[#93C5FD] truncate pr-2">
              {item.eyebrow}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('prev')}
                aria-label="Previous celestial object"
                className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.1] text-[#CBD5E1] hover:border-white/35 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('next')}
                aria-label="Next celestial object"
                className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.1] text-[#CBD5E1] hover:border-white/35 hover:text-white cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel and return to universe"
                className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-sm border border-white/[0.12] text-[#DCE5F4] hover:border-[#38BDF8] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="px-6 py-6 space-y-6">
            <div>
              <h2
                className="font-display font-medium leading-[1.08] tracking-[-0.02em] text-white"
                style={{ fontSize: 'clamp(1.85rem, 2.8vw, 2.35rem)' }}
              >
                {item.name}
              </h2>
              <p className="mt-2 font-sans text-[15px] font-normal text-[#A5CCF8] leading-[1.45]">
                {item.subtitle}
              </p>
              <p className="mt-4 font-sans text-[14px] leading-[1.68] text-[#C5D1E5]">
                {item.summary}
              </p>
            </div>

            {/* Verified scientific statistics */}
            <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-y border-white/[0.08] py-5">
              {item.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="font-sans text-[11.5px] font-medium text-[#8FA2C2]">{fact.label}</dt>
                  <dd className="mt-1 font-display text-[16px] font-medium text-white tabular-nums">
                    {fact.value}
                    {fact.unit && (
                      <span className="ml-1 font-sans text-[11.5px] font-normal text-[#8FA2C2]">
                        {fact.unit}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            {/* Key characteristics */}
            <div>
              <h3 className="font-sans text-[11.5px] font-semibold tracking-[0.1em] uppercase text-[#8FA2C2]">
                Key characteristics
              </h3>
              <ul className="mt-3 space-y-2.5 font-sans text-[13.5px] leading-[1.62] text-[#B8C5DC]">
                {item.highlights.map((h, i) => (
                  <li key={h} className="flex gap-3">
                    <span className="font-display text-[12px] font-medium text-[#38BDF8] tabular-nums pt-0.5 shrink-0">
                      0{i + 1}
                    </span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Honest visual disclosure */}
            <p className="border-t border-white/[0.07] pt-4 font-sans text-[12px] leading-[1.6] text-[#7D8EAD]">
              <span className="text-[#CBD5E1] font-medium">Visual note: </span>
              {item.visualNote} Nebula hues in scientific photography are frequently enhanced or
              mapped from non-visible wavelengths and may differ from raw human-eye appearance.
            </p>

            {/* Authoritative source references */}
            <div className="space-y-2 pb-1">
              <h3 className="font-sans text-[11.5px] font-semibold tracking-[0.1em] uppercase text-[#8FA2C2] mb-2">
                Source references
              </h3>
              {item.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-3 border-b border-white/[0.06] pb-2 text-[12.5px] text-[#DCE5F4] hover:text-[#38BDF8]"
                >
                  <span>
                    {src.label}
                    <span className="text-[#7D8EAD]"> · {src.institution}</span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#7D8EAD] group-hover:text-[#38BDF8]" />
                </a>
              ))}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
