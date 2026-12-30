import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { cosmicAudio } from '../audio/cosmicAudio';

interface AudioControlProps {
  onAudioStateChange?: (enabled: boolean) => void;
}

export function AudioControl({ onAudioStateChange }: AudioControlProps) {
  const [enabled, setEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.42);
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    return () => {
      cosmicAudio.dispose();
    };
  }, []);

  const toggleSound = async () => {
    const next = !enabled;
    const ok = await cosmicAudio.setEnabled(next);
    const active = next && ok;
    setEnabled(active);
    if (active) setMuted(false);
    onAudioStateChange?.(active);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    cosmicAudio.setMuted(next);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    cosmicAudio.setVolume(v);
    if (v > 0 && muted) {
      setMuted(false);
      cosmicAudio.setMuted(false);
    }
  };

  return (
    <div className="fixed right-5 bottom-5 md:right-8 md:bottom-7 z-[55] flex flex-col items-end gap-2">
      <AnimatePresence>
        {panelOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-[248px] rounded-sm border border-white/[0.12] bg-[#060B17]/95 p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] font-medium text-[#E0F2FE]">Cosmic soundscape</span>
              <button
                type="button"
                onClick={toggleMute}
                disabled={!enabled}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="text-[11.5px] font-medium text-[#9EB0CE] transition-colors hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                {muted ? 'Unmute' : 'Mute'}
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={handleVolume}
                disabled={!enabled}
                aria-label="Audio volume"
                className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-[#38BDF8] disabled:opacity-35 disabled:cursor-not-allowed"
              />
              <span className="w-9 text-right font-sans text-[11.5px] font-medium text-[#9EB0CE] tabular-nums">
                {muted || !enabled ? '0%' : `${Math.round(volume * 100)}%`}
              </span>
            </div>

            <p className="mt-3 border-t border-white/[0.08] pt-2.5 text-[11px] leading-relaxed text-[#7D8EAD]">
              Artistic interpretation only. Sound does not propagate through the vacuum of space.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center rounded-sm border border-white/[0.14] bg-[#060B17]/94 shadow-xl">
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={enabled}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 font-sans text-[11.5px] font-medium tracking-[0.04em] uppercase text-[#DCE5F4] transition-colors hover:text-white cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          {enabled && !muted ? (
            <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[#8FA2C2]" />
          )}
          <span>{enabled ? (muted ? 'Sound muted' : 'Sound on') : 'Sound off'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPanelOpen((prev) => !prev)}
          aria-expanded={panelOpen}
          aria-label="Audio volume and settings"
          className="border-l border-white/[0.1] px-2.5 py-2.5 text-[11px] text-[#8FA2C2] transition-colors hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          {panelOpen ? 'Hide' : 'Vol'}
        </button>
      </div>
    </div>
  );
}
