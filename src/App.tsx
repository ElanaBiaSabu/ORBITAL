import { useCallback, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import {
  getAllUniverseDossiers,
  getDossierById,
} from './data/astronomyData';
import {
  Universe3D,
  type Universe3DHandle,
  type UniverseRegionInfo,
} from './components/Universe3D';
import { FloatingNav } from './components/FloatingNav';
import { JourneyHud } from './components/JourneyHud';
import { CelestialDossier } from './components/CelestialDossier';
import { AboutOverlay } from './components/AboutOverlay';
import { CinematicIntro } from './components/CinematicIntro';
import { AudioControl } from './components/AudioControl';
import { cosmicAudio } from './audio/cosmicAudio';

const INTRO_STORAGE_KEY = 'orbital_intro_seen_v1';

const UNIVERSE_OBJECT_IDS = new Set([
  'spiral-galaxy',
  'orion-nebula',
  'carina-nebula',
  'pleiades',
  'sagittarius-a-star',
  'sun',
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
]);

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const universeRef = useRef<Universe3DHandle | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [showOpeningHero, setShowOpeningHero] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [region, setRegion] = useState<UniverseRegionInfo>({
    label: 'Deep Space · Spiral Galaxy Horizon',
    progress: 0,
    mode: 'journey',
  });

  const [introActive, setIntroActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return false;
    try {
      return !window.sessionStorage.getItem(INTRO_STORAGE_KEY);
    } catch {
      return false;
    }
  });

  const introPhaseRef = useRef<number>(introActive ? 1 : 7);

  const allDossiers = useMemo(
    () => getAllUniverseDossiers().filter((d) => UNIVERSE_OBJECT_IDS.has(d.id)),
    []
  );
  const activeDossier = useMemo(
    () => (selectedId ? getDossierById(selectedId) : null),
    [selectedId]
  );

  const handleIntroPhase = useCallback((phase: number) => {
    introPhaseRef.current = phase;
  }, []);

  const handleIntroComplete = useCallback(() => {
    introPhaseRef.current = 7;
    setIntroActive(false);
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    cosmicAudio.playTransitionImpact(0.7);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setSelectedId(null);
    setAboutOpen(false);
    setShowOpeningHero(true);
    universeRef.current?.resetView();
    introPhaseRef.current = 1;
    setIntroActive(true);
  }, []);

  const handleFirstInteract = useCallback(() => {
    setShowOpeningHero(false);
  }, []);

  const handleJumpRegion = useCallback((t: number) => {
    setAboutOpen(false);
    setShowOpeningHero(t === 0 ? true : false);
    universeRef.current?.setJourneyRegion(t);
  }, []);

  const handleFocusEarth = useCallback(() => {
    setAboutOpen(false);
    setShowOpeningHero(false);
    universeRef.current?.flyToObject('earth');
  }, []);

  const handleNavigateDossier = useCallback(
    (dir: 'prev' | 'next') => {
      if (!selectedId) return;
      const idx = allDossiers.findIndex((d) => d.id === selectedId);
      if (idx === -1) return;
      const nextIdx =
        dir === 'next'
          ? (idx + 1) % allDossiers.length
          : (idx - 1 + allDossiers.length) % allDossiers.length;
      const nextId = allDossiers[nextIdx].id;
      universeRef.current?.flyToObject(nextId);
    },
    [allDossiers, selectedId]
  );

  const handleBeginExploring = useCallback(() => {
    setShowOpeningHero(false);
    cosmicAudio.playTransitionImpact(0.65);
    universeRef.current?.setJourneyRegion(0.42);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-screen w-screen overflow-hidden bg-[#04070E] text-[#EDF2FB] selection:bg-[#38BDF8]/25 selection:text-white">
        {/* ONE continuous, interactive full-screen 3D universe */}
        <Universe3D
          ref={universeRef}
          introPhaseRef={introPhaseRef}
          selectedObjectId={selectedId}
          suppressProximityLabels={showOpeningHero || aboutOpen}
          onSelectObject={setSelectedId}
          onRegionChange={setRegion}
          onHistoryChange={setCanGoBack}
          onFirstInteract={handleFirstInteract}
        />

        {/* Optional cinematic opening sequence synced to the live 3D universe */}
        <CinematicIntro
          active={introActive}
          onPhaseChange={handleIntroPhase}
          onComplete={handleIntroComplete}
        />

        {/* Minimal floating chrome hovering cleanly over the open universe */}
        <div
          className={`transition-opacity duration-700 ${
            introActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          aria-hidden={introActive}
        >
          <FloatingNav
            onJumpRegion={handleJumpRegion}
            onFocusEarth={handleFocusEarth}
            onOpenAbout={() => setAboutOpen(true)}
            onReplayIntro={handleReplayIntro}
            regionProgress={region.progress}
            selectedId={selectedId}
          />

          {/* Subtle dark left-side scrim preserving hero readability without hiding the cosmos */}
          <AnimatePresence>
            {showOpeningHero && !selectedId && !aboutOpen && (
              <motion.div
                key="hero-scrim"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none fixed inset-0 z-[18]"
                style={{
                  background:
                    'linear-gradient(95deg, rgba(2,4,9,0.78) 0%, rgba(2,4,9,0.44) 42%, rgba(2,4,9,0.08) 68%, rgba(2,4,9,0) 100%)',
                }}
              />
            )}
            {showOpeningHero && !selectedId && !aboutOpen && (
              <motion.section
                key="hero-copy"
                aria-label="Opening title"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none fixed inset-0 z-20 flex items-center pt-20 pb-24"
              >
                <div className="mx-auto w-full max-w-[1440px] px-6 md:px-12">
                  <div className="max-w-[660px]">
                    <p className="mb-4 font-sans text-[12px] font-medium tracking-[0.14em] text-[#93C5FD] uppercase [text-shadow:0_2px_12px_rgba(4,7,14,0.95)]">
                      Real-Time Interactive 3D Universe
                    </p>
                    <h1
                      className="font-display font-medium text-white leading-[1.08] tracking-[-0.025em] [text-shadow:0_4px_26px_rgba(4,7,14,0.88)]"
                      style={{ fontSize: 'clamp(2.25rem, 4.6vw, 4.1rem)' }}
                    >
                      Somewhere, beyond everything we know.
                    </h1>
                    <p className="mt-5 max-w-[44ch] font-sans font-normal text-[#D3E0F4] leading-[1.6] [text-shadow:0_2px_14px_rgba(4,7,14,0.95)]" style={{ fontSize: 'clamp(0.98rem, 1.25vw, 1.125rem)' }}>
                      A journey through the extraordinary universe.
                    </p>
                    <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-6">
                      <button
                        type="button"
                        onClick={handleBeginExploring}
                        className="inline-flex items-center rounded-sm bg-[#38BDF8] px-7 py-3.5 font-sans text-[14px] font-semibold tracking-[0.01em] text-[#04070E] transition-colors hover:bg-[#7DD3FC] cursor-pointer whitespace-nowrap shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
                      >
                        Begin exploring
                      </button>
                      <button
                        type="button"
                        onClick={handleFocusEarth}
                        className="font-sans text-[14px] font-medium tracking-[0.01em] text-[#DCEBFF] hover:text-white underline underline-offset-8 decoration-white/30 hover:decoration-[#38BDF8] transition-colors cursor-pointer whitespace-nowrap [text-shadow:0_2px_12px_rgba(4,7,14,0.95)]"
                      >
                        Approach Earth
                      </button>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Quiet bottom-left region readout + hairline travel rail + zoom/reset */}
          <JourneyHud
            region={region}
            hasSelection={Boolean(selectedId)}
            canGoBack={canGoBack}
            onSeekProgress={handleJumpRegion}
            onZoom={(d) => universeRef.current?.zoomBy(d)}
            onGoBack={() => universeRef.current?.goBack()}
            onReset={() => handleJumpRegion(0)}
          />
        </div>

        {/* Accessible ambient audio control (OFF by default, never autoplays) */}
        <AudioControl />

        {/* Sophisticated floating dossier panel when any celestial object is clicked */}
        <CelestialDossier
          item={activeDossier}
          onClose={() => setSelectedId(null)}
          onNavigate={handleNavigateDossier}
        />

        {/* Floating About ORBITAL modal preserving mission, sources, and visual disclosure */}
        <AboutOverlay open={aboutOpen} onClose={() => setAboutOpen(false)} />
      </div>
    </MotionConfig>
  );
}
