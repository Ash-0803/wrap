import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import type { Question, RankedNominee } from '../types/awards';
import { getPersonPalette } from '../data/awardsData';
import {
  resolvePersonCaricPhoto,
  resolvePersonRealPhoto,
  type RuntimeMediaState,
} from '../utils/mediaLoader';
import { PersonAvatar } from './PersonAvatar';

interface NomineeStatsProps {
  question: Question;
  totalQuestions: number;
  nominee: RankedNominee;
  totalNomineesInRun: number;
  isLastNomineeBeforeWinner: boolean;
  direction: number;
  media: RuntimeMediaState;
  onNext: () => void;
  onPrev: () => void;
}

export const NomineeStats: React.FC<NomineeStatsProps> = ({
  question,
  totalQuestions,
  nominee,
  totalNomineesInRun,
  isLastNomineeBeforeWinner,
  direction,
  media,
  onNext,
  onPrev,
}) => {
  const realUrl = resolvePersonRealPhoto(nominee.id, nominee.name, media);
  const caricUrl = resolvePersonCaricPhoto(nominee.id, nominee.name, media);
  const palette = getPersonPalette(nominee.id);

  const [displayPct, setDisplayPct] = useState(0);

  useEffect(() => {
    setDisplayPct(0);
    const start = performance.now();
    const duration = 1250;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayPct(nominee.percentage * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [nominee.id, nominee.percentage]);

  return (
    <motion.div
      // Stay centered and open/close symmetrically with Lens Bloom (no horizontal slide!)
      initial={
        direction < 0
          ? { clipPath: 'circle(14% at 50% 48%)', scale: 0.92 }
          : { clipPath: 'circle(155% at 50% 48%)', scale: 1 }
      }
      animate={{ clipPath: 'circle(155% at 50% 48%)', scale: 1 }}
      exit={
        direction >= 0
          ? { clipPath: 'circle(12% at 50% 48%)', scale: 0.9 }
          : { scale: 0.98 }
      }
      transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#F5F2EB] text-stone-900 select-none"
    >
      {/* Continuous horizontal hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-0 h-[1px] -translate-y-1/2 bg-stone-900/12" />

      {/* Top Floating Pill */}
      <header className="relative z-40 flex items-center justify-center px-4 pt-5 sm:pt-7">
        <div className="inline-flex items-center gap-3 rounded-full border border-stone-900/10 bg-white/85 px-5 py-2 shadow-[0_8px_30px_rgba(24,20,16,0.06)] backdrop-blur-md">
          <span className="text-lg">{question.emoji}</span>
          <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-400 border-r border-stone-200 pr-3">
            Q{String(question.index).padStart(2, '0')}/{String(totalQuestions).padStart(2, '0')}
          </span>
          <span className="max-w-[240px] sm:max-w-md truncate text-xs sm:text-sm font-medium text-stone-800">
            {question.title}
          </span>
        </div>
      </header>

      {/* Main 3-Column Stage: Left (Real) | Middle (Stats unfold from center) | Right (Caricature) */}
      <main className="relative z-20 mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 sm:px-10">
        <div className="grid w-full grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-8">
          {/* LEFT: Real Image (flies directly from Lens Bloom's center card!) */}
          <div className="md:col-span-4 flex justify-center">
            <div className="relative">
              <div
                className="pointer-events-none mx-auto h-2.5 w-[86%] rounded-t-[6px]"
                style={{ backgroundColor: palette.stackColors[1] }}
              />
              <motion.div
                layoutId={`real-card-${nominee.id}`}
                animate={{ rotate: -2 }}
                transition={{ type: 'spring', stiffness: 115, damping: 20, mass: 1.1 }}
                className="relative h-[220px] w-[170px] sm:h-[340px] sm:w-[255px] lg:h-[400px] lg:w-[300px] overflow-hidden rounded-[8px] bg-stone-900 shadow-[0_26px_60px_-14px_rgba(24,20,16,0.38)] ring-1 ring-black/10"
              >
                <PersonAvatar
                  personId={nominee.id}
                  name={nominee.name}
                  photoUrl={realUrl}
                  className="h-full w-full"
                  initialsClassName="text-5xl"
                />
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-stone-900 shadow backdrop-blur-sm">
                  REAL
                </div>
              </motion.div>
            </div>
          </div>

          {/* MIDDLE: Stats unfolding from the split */}
          <motion.div
            initial={{ scaleX: 0.25, scaleY: 0.85 }}
            animate={{ scaleX: 1, scaleY: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 1.05 }}
            className="md:col-span-4 flex flex-col items-center text-center bg-[#F5F2EB]/95 rounded-3xl px-5 py-6 shadow-[0_12px_40px_rgba(24,20,16,0.06)] ring-1 ring-stone-900/10 origin-center"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-600">
              RANK #{nominee.rank} OF {totalNomineesInRun}
            </span>

            <h1 className="mt-4 font-serif-editorial text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-stone-950">
              {nominee.name}
            </h1>

            <div className="my-4 h-[1px] w-16 bg-stone-300" />

            <div className="flex flex-col items-center">
              <span className="font-condensed text-6xl sm:text-7xl leading-none tracking-tight text-stone-950">
                {displayPct.toFixed(1)}%
              </span>
              <span className="mt-2 font-mono-tabular text-xs sm:text-sm font-medium text-stone-600">
                {nominee.votes} of {question.totalVotes} votes
              </span>
            </div>

            <div className="mt-5 w-full max-w-[240px]">
              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-300/60">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(4, nominee.percentage)}%` }}
                  transition={{ duration: 1.15, ease: 'easeOut' }}
                  className="h-full rounded-full bg-stone-950"
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono-tabular text-[10px] text-stone-400">
                <span>0%</span>
                <span>VOTE SHARE</span>
                <span>100%</span>
              </div>
            </div>
          </motion.div>

          {/* RIGHT: Caricature Image (peels out right from Lens Bloom's backing tab!) */}
          <div className="md:col-span-4 flex justify-center">
            <div className="relative">
              <div
                className="pointer-events-none mx-auto h-2.5 w-[86%] rounded-t-[6px]"
                style={{ backgroundColor: palette.stackColors[2] }}
              />
              <motion.div
                layoutId={`caric-card-${nominee.id}`}
                animate={{ rotate: 2 }}
                transition={{ type: 'spring', stiffness: 115, damping: 20, mass: 1.1 }}
                className="relative h-[220px] w-[170px] sm:h-[340px] sm:w-[255px] lg:h-[400px] lg:w-[300px] overflow-hidden rounded-[8px] bg-stone-900 shadow-[0_26px_60px_-14px_rgba(24,20,16,0.38)] ring-1 ring-black/10"
              >
                <PersonAvatar
                  personId={nominee.id}
                  name={nominee.name}
                  photoUrl={caricUrl}
                  className="h-full w-full"
                  initialsClassName="text-5xl"
                />
                <div className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-stone-950/85 px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200 shadow backdrop-blur-sm">
                  CARICATURE
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Controls */}
      <footer className="relative z-40 flex items-center justify-center gap-3 pb-20 sm:pb-24 px-6">
        <button
          onClick={onPrev}
          className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/85 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-700 shadow-sm backdrop-blur-md transition hover:border-stone-500 hover:bg-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>

        <button
          onClick={onNext}
          className="group inline-flex items-center gap-2.5 rounded-full bg-stone-950 px-7 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-white shadow-[0_12px_28px_-6px_rgba(0,0,0,0.35)] transition hover:scale-[1.03] hover:bg-stone-800 cursor-pointer"
        >
          {isLastNomineeBeforeWinner ? (
            <>
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span>Reveal Winner</span>
            </>
          ) : (
            <span>Next Nominee</span>
          )}
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </button>
      </footer>
    </motion.div>
  );
};
