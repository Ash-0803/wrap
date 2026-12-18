import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Question } from '../types/awards';

interface WinnerVideoStageProps {
  question: Question;
  totalQuestions: number;
  videoUrl: string;
  autoAdvance: boolean;
  isLastQuestion: boolean;
  direction: number;
  onNext: () => void;
  onPrev: () => void;
}

export const WinnerVideoStage: React.FC<WinnerVideoStageProps> = ({
  question,
  totalQuestions,
  videoUrl,
  autoAdvance,
  isLastQuestion,
  direction,
  onNext,
  onPrev,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    vid.muted = false;

    const attemptPlay = async () => {
      try {
        await vid.play();
        setIsPlaying(true);
        setIsMuted(false);
      } catch {
        vid.muted = true;
        setIsMuted(true);
        try {
          await vid.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
    };

    attemptPlay();
  }, [videoUrl]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  const replay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    vid.play();
    setIsPlaying(true);
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !vid.duration) return;
    setProgress((vid.currentTime / vid.duration) * 100);
  };

  return (
    <motion.div
      initial={{ x: direction >= 0 ? '100vw' : '-100vw' }}
      animate={{ x: 0 }}
      exit={{ x: direction >= 0 ? '-100vw' : '100vw' }}
      transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[#060606] text-white select-none"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.12) 0%, rgba(6, 6, 6, 1) 70%)',
        }}
      />

      <header className="relative z-30 flex items-center justify-between px-6 pt-5 sm:px-12 sm:pt-7">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 backdrop-blur-md">
          <Film className="h-3.5 w-3.5 text-amber-300" />
          <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200">
            WINNER MOMENT • Q{String(question.index).padStart(2, '0')}/{String(totalQuestions).padStart(2, '0')}
          </span>
        </div>

        <div className="hidden sm:block text-sm text-stone-300">
          {question.emoji}{' '}
          <span className="font-semibold text-white">
            {question.winners.map((w) => w.name).join(' & ')}
          </span>{' '}
          — {question.title}
        </div>
      </header>

      <main className="relative z-20 flex flex-1 items-center justify-center px-6 py-4">
        <motion.div
          initial={{ scale: 0.78 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 115, damping: 20 }}
          className="relative flex max-h-[68vh] w-fit max-w-4xl min-w-[300px] sm:min-w-[340px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
        >
          <video
            ref={videoRef}
            src={videoUrl}
            playsInline
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => {
              setIsPlaying(false);
              if (autoAdvance) onNext();
            }}
            onClick={togglePlay}
            className="max-h-[58vh] w-auto max-w-full bg-black object-contain cursor-pointer"
          />

          <div className="flex flex-col bg-stone-950/90 px-4 py-3 border-t border-white/10">
            <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-amber-300 transition-[width] duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={togglePlay}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <button
                  onClick={toggleMute}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-stone-200 transition hover:bg-white/20 cursor-pointer"
                >
                  {isMuted ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-amber-300" />
                      <span>Unmute</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Sound On</span>
                    </>
                  )}
                </button>
                <button
                  onClick={replay}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-stone-300 transition hover:bg-white/20 hover:text-white cursor-pointer"
                  title="Replay"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-stone-400">
                {question.winners.map((w) => w.name).join(' & ')}
              </span>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-30 flex items-center justify-center gap-3 pb-20 sm:pb-24 px-6">
        <button
          onClick={onPrev}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-300 backdrop-blur-md transition hover:border-white/35 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Winner Card</span>
        </button>

        <button
          onClick={onNext}
          className="group inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-stone-950 shadow-xl transition hover:scale-[1.03] hover:bg-amber-200 cursor-pointer"
        >
          <span>{isLastQuestion ? 'Recap & Credits' : 'Next Question'}</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </button>
      </footer>
    </motion.div>
  );
};
