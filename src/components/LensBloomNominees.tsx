import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import type { Question, RankedNominee } from '../types/awards';
import { getPersonPalette } from '../data/awardsData';
import { resolvePersonNomineePhoto, type RuntimeMediaState } from '../utils/mediaLoader';
import { PersonAvatar } from './PersonAvatar';

interface LensBloomNomineesProps {
  question: Question;
  totalQuestions: number;
  nominee: RankedNominee;
  totalNomineesInRun: number;
  fromQuestion: boolean;
  direction: number;
  media: RuntimeMediaState;
  onNextStats: () => void;
  onPrev: () => void;
}

const ROMAN_NUMERALS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
];

export const LensBloomNominees: React.FC<LensBloomNomineesProps> = ({
  question,
  totalQuestions,
  nominee,
  totalNomineesInRun,
  fromQuestion,
  direction,
  media,
  onNextStats,
  onPrev,
}) => {
  const winnersList =
    nominee.coNominees && nominee.coNominees.length > 1
      ? nominee.coNominees
      : [nominee];
  const isMultiWinner = winnersList.length > 1;
  const roman = ROMAN_NUMERALS[nominee.rank - 1] || String(nominee.rank);
  const rankBadgeText = isMultiWinner
    ? winnersList.map(() => `#${nominee.rank}`).join(', ')
    : `#${nominee.rank}`;

  // Always bloom smoothly from center (no horizontal slide between nominees)
  const containerInitial = {
    clipPath: 'circle(12% at 50% 48%)',
    scale: 0.92,
  };

  const containerAnimate = {
    clipPath: 'circle(155% at 50% 48%)',
    scale: 1,
  };

  // Stay centered on exit so layoutId splits cleanly into Stats or blooms into Winner
  const containerExit =
    direction < 0 && nominee.rank === totalNomineesInRun
      ? { clipPath: 'circle(10% at 45% 48%)', scale: 0.85 }
      : { scale: 0.98 };

  return (
    <motion.div
      initial={containerInitial}
      animate={containerAnimate}
      exit={containerExit}
      transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#F5F2EB] text-stone-900 select-none"
    >
      {/* Signature Lens Bloom horizontal hairline drawing outward from center */}
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.05, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 top-1/2 z-0 h-[1px] -translate-y-1/2 origin-center bg-stone-900/15"
      />

      {/* Top Floating Pill */}
      <motion.header
        initial={{ y: -36 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-40 flex items-center justify-center px-4 pt-5 sm:pt-7"
      >
        <div className="inline-flex items-center gap-3 rounded-full border border-stone-900/10 bg-white/85 px-5 py-2 shadow-[0_8px_30px_rgba(24,20,16,0.06)] backdrop-blur-md">
          <span className="font-serif-editorial text-lg font-bold italic text-stone-950">
            {question.emoji}
          </span>
          <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-400 border-r border-stone-200 pr-3">
            Q{String(question.index).padStart(2, '0')}/{String(totalQuestions).padStart(2, '0')}
          </span>
          <span className="max-w-[240px] sm:max-w-md truncate text-xs sm:text-sm font-medium text-stone-800">
            {question.title}
          </span>
        </div>
      </motion.header>

      {/* Main Lens Bloom Stage */}
      <div className="relative z-20 mx-auto flex w-full max-w-6xl flex-1 items-center justify-between px-6 sm:px-12 lg:px-16">
        {/* Left Anchor: Nominee Number & Tie Callout */}
        <motion.div
          initial={{ x: -45 }}
          animate={{ x: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="hidden md:flex w-[220px] lg:w-[260px] shrink-0 flex-col items-start bg-[#F5F2EB] pr-6 py-3"
        >
          {isMultiWinner && (
            <motion.span
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, type: 'spring', stiffness: 240, damping: 18 }}
              className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-600/35 bg-amber-500/15 px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-amber-900"
            >
              <Sparkles className="h-3 w-3 text-amber-700" />
              <span>It’s a Tie!</span>
            </motion.span>
          )}
          <div className="flex items-baseline gap-3">
            <span className="font-serif-editorial text-4xl lg:text-5xl italic text-stone-400">
              ({roman})
            </span>
            <h2 className="font-serif-editorial text-4xl lg:text-5xl font-medium tracking-tight text-stone-950">
              {isMultiWinner
                ? winnersList.map(() => nominee.rank).join(',')
                : `#${nominee.rank}`}
            </h2>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-stone-500">
            {isMultiWinner
              ? `It’s a tie for #1! ${winnersList.length} contenders share the top spot — press Next to reveal the winners.`
              : `Nominee ${nominee.rank} of ${totalNomineesInRun} • Press Next to reveal ${
                  nominee.isWinner ? 'the winner' : 'stats'
                }`}
          </p>
        </motion.div>

        {/* Center Stacked Portrait Card(s) */}
        <div className="relative flex flex-1 flex-col items-center justify-center">
          {isMultiWinner && (
            <motion.div
              initial={{ y: -12, scale: 0.88, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ delay: 0.12, type: 'spring', stiffness: 200, damping: 18 }}
              className="mb-4 inline-flex items-center gap-2.5 rounded-full border border-stone-900/15 bg-white/95 px-5 py-1.5 shadow-[0_10px_28px_rgba(24,20,16,0.1)] backdrop-blur-md"
            >
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              <span className="font-serif-editorial text-lg sm:text-xl font-bold italic text-stone-950">
                It’s a Tie!
              </span>
              <span className="border-l border-stone-200 pl-2.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-500">
                #{nominee.rank} &amp; #{nominee.rank}
              </span>
            </motion.div>
          )}

          <motion.div
            layoutId={
              fromQuestion
                ? `question-hero-${question.id}`
                : nominee.isWinner
                ? `winner-hero-${question.id}`
                : undefined
            }
            initial={fromQuestion ? { scale: 0.72, rotate: 4 } : { scale: 0.94 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 1.1 }}
            onClick={onNextStats}
            className={`relative cursor-pointer flex items-center justify-center ${
              isMultiWinner ? 'gap-5 sm:gap-9' : ''
            }`}
          >
            {isMultiWinner && (
              <motion.div
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.22, type: 'spring', stiffness: 240, damping: 18 }}
                className="pointer-events-none absolute top-1/2 left-1/2 z-30 flex h-10 w-10 sm:h-12 sm:w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-amber-400/70 bg-stone-950 font-serif-editorial text-lg sm:text-xl italic font-bold text-amber-300 shadow-[0_10px_28px_rgba(0,0,0,0.35)]"
              >
                &amp;
              </motion.div>
            )}
            {winnersList.map((person, idx) => {
              const pPalette = getPersonPalette(person.id);
              const pUrl = resolvePersonNomineePhoto(person.id, person.name, media);
              const isPrimary = idx === 0;
              return (
                <div key={person.id} className="group relative flex flex-col items-center">
                  {/* 3 Stepped Colored Backing Cards — front tab peels out into Real photo on Next! */}
                  <div className="pointer-events-none relative mx-auto flex w-full flex-col items-center">
                    <motion.div
                      initial={{ y: 12 }}
                      animate={{ y: 0 }}
                      transition={{ delay: 0.08, type: 'spring', stiffness: 220, damping: 20 }}
                      className="h-3 w-[72%] rounded-t-[6px] transition-transform duration-300 group-hover:-translate-y-1.5"
                      style={{ backgroundColor: pPalette.stackColors[0] }}
                    />
                    <motion.div
                      initial={{ y: 10 }}
                      animate={{ y: 0 }}
                      transition={{ delay: 0.04, type: 'spring', stiffness: 220, damping: 20 }}
                      className="h-3 w-[82%] rounded-t-[6px] -mt-0.5 transition-transform duration-300 group-hover:-translate-y-1"
                      style={{ backgroundColor: pPalette.stackColors[1] }}
                    />
                    <motion.div
                      layoutId={isPrimary ? `real-card-${nominee.id}` : undefined}
                      className="h-3 w-[91%] rounded-t-[6px] -mt-0.5 transition-transform duration-300 group-hover:-translate-y-0.5"
                      style={{ backgroundColor: pPalette.stackColors[2] }}
                    />
                  </div>

                  {/* Main Tall Caricature Card — glides into Caricature slot on Stats reveal! */}
                  <motion.div
                    layoutId={isPrimary ? `caric-card-${nominee.id}` : undefined}
                    className={`relative overflow-hidden rounded-[6px] bg-stone-900 shadow-[0_30px_70px_-14px_rgba(24,20,16,0.42)] ring-1 ring-black/10 transition-transform duration-300 group-hover:-translate-y-1 ${
                      isMultiWinner
                        ? 'h-[225px] w-[165px] sm:h-[320px] sm:w-[235px] lg:h-[375px] lg:w-[275px]'
                        : 'h-[340px] w-[255px] sm:h-[420px] sm:w-[315px] lg:h-[460px] lg:w-[345px]'
                    }`}
                  >
                    <PersonAvatar
                      personId={person.id}
                      name={person.name}
                      photoUrl={pUrl}
                      className="h-full w-full"
                      initialsClassName={isMultiWinner ? 'text-5xl' : 'text-7xl'}
                    />

                    <div className="pointer-events-none absolute top-3.5 left-3.5 rounded-full bg-black/55 px-3 py-1 font-mono-tabular text-xs font-semibold tracking-wider text-white backdrop-blur-md">
                      #{nominee.rank}
                    </div>
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
        </div>

        {/* Right Concentric Orbital Ring Counter */}
        <motion.div
          initial={{ x: 45, rotate: -18 }}
          animate={{ x: 0, rotate: 0 }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          className="hidden md:flex w-[160px] lg:w-[200px] shrink-0 items-center justify-end bg-[#F5F2EB] pl-6"
        >
          <div className="relative flex h-28 w-28 lg:h-32 lg:w-32 items-center justify-center">
            <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full">
              <circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke="#292524"
                strokeWidth="1.2"
                opacity="0.78"
              />
              <circle
                cx="60"
                cy="60"
                r="41"
                fill="none"
                stroke="#292524"
                strokeWidth="0.9"
                opacity="0.55"
              />
              <path
                d="M 16 42 A 48 48 0 0 1 78 13"
                fill="none"
                stroke="#292524"
                strokeWidth="1.1"
                strokeLinecap="round"
                opacity="0.4"
              />
              <path
                d="M 98 84 A 52 52 0 0 1 32 104"
                fill="none"
                stroke="#292524"
                strokeWidth="1.1"
                strokeLinecap="round"
                opacity="0.4"
              />
            </svg>
            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="font-serif-editorial text-2xl lg:text-3xl font-medium tracking-tight text-stone-900">
                {isMultiWinner
                  ? winnersList.map(() => nominee.rank).join(',')
                  : `${nominee.rank}/${totalNomineesInRun}`}
              </span>
              {isMultiWinner && (
                <span className="font-mono-tabular text-[9px] font-bold uppercase tracking-[0.2em] text-amber-800">
                  TIE
                </span>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Controls */}
      <motion.footer
        initial={{ y: 36 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-40 flex flex-col items-center gap-3 pb-20 sm:pb-24 px-6"
      >
        <p className="md:hidden font-serif-editorial text-xl text-stone-900">
          <span className="italic text-stone-400">({roman})</span>{' '}
          {isMultiWinner
            ? `It’s a tie! ${rankBadgeText}`
            : `Nominee #${nominee.rank} of ${totalNomineesInRun}`}
        </p>

        <p className="font-mono-tabular text-[10px] uppercase tracking-[0.26em] text-stone-400">
          {isMultiWinner
            ? `IT’S A TIE! • #${nominee.rank} & #${nominee.rank} • NEXT TO REVEAL WINNERS`
            : `NOMINEE #${nominee.rank} • ${
                nominee.isWinner ? 'NEXT TO REVEAL WINNER' : 'NEXT TO REVEAL STATS'
              }`}
        </p>

        <div className="flex items-center gap-3">
          <button
            onClick={onPrev}
            className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/85 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-700 shadow-sm backdrop-blur-md transition hover:border-stone-500 hover:bg-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </button>

          <button
            onClick={onNextStats}
            className="group inline-flex items-center gap-2.5 rounded-full bg-stone-950 px-7 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-white shadow-[0_12px_28px_-6px_rgba(0,0,0,0.35)] transition hover:scale-[1.03] hover:bg-stone-800 cursor-pointer"
          >
            {nominee.isWinner ? (
              <>
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>{isMultiWinner ? 'Next: Reveal Winners' : 'Next: Reveal Winner'}</span>
              </>
            ) : (
              <span>Next: Reveal Stats</span>
            )}
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
      </motion.footer>
    </motion.div>
  );
};
