import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Crown, Play, Sparkles, Trophy } from 'lucide-react';
import type { Question } from '../types/awards';
import {
  resolvePersonCaricPhoto,
  resolvePersonRealPhoto,
  type RuntimeMediaState,
} from '../utils/mediaLoader';
import { PersonAvatar } from './PersonAvatar';

interface WinnerRevealProps {
  question: Question;
  totalQuestions: number;
  media: RuntimeMediaState;
  videoUrl: string | null;
  enableConfetti: boolean;
  isLastQuestion: boolean;
  direction: number;
  onNext: () => void;
  onPrev: () => void;
}

export const WinnerReveal: React.FC<WinnerRevealProps> = ({
  question,
  totalQuestions,
  media,
  videoUrl,
  enableConfetti,
  isLastQuestion,
  direction,
  onNext,
  onPrev,
}) => {
  const [displayPct, setDisplayPct] = useState(0);
  const topPct = question.winners[0]?.percentage ?? 0;

  useEffect(() => {
    setDisplayPct(0);
    const start = performance.now();
    const duration = 1500;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayPct(topPct * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [question.id, topPct]);

  useEffect(() => {
    if (!enableConfetti) return;
    const colors = ['#FDE68A', '#F59E0B', '#FFFFFF', '#FBBF24', '#FB7185'];

    const t1 = setTimeout(() => {
      confetti({
        particleCount: 75,
        spread: 85,
        origin: { y: 0.54 },
        colors,
        disableForReducedMotion: true,
      });
    }, 220);

    const t2 = setTimeout(() => {
      confetti({
        particleCount: 40,
        angle: 60,
        spread: 55,
        origin: { x: 0.15, y: 0.65 },
        colors,
        disableForReducedMotion: true,
      });
      confetti({
        particleCount: 40,
        angle: 120,
        spread: 55,
        origin: { x: 0.85, y: 0.65 },
        colors,
        disableForReducedMotion: true,
      });
    }, 480);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [question.id, enableConfetti]);

  const podium = question.nominees.slice(0, question.winners.length > 1 ? 5 : 4);

  const marginBadge = question.isTie
    ? `It’s a Tie! • ${question.winners.length}-Way Deadlock`
    : question.marginVotes >= 15
    ? `Landslide • +${question.marginVotes} votes ahead`
    : question.marginVotes === 1
    ? `Photo Finish • Won by 1 vote`
    : `+${question.marginVotes} votes ahead of #2`;

  return (
    <motion.div
      // Spotlight iris expands outward from center behind the #1 card (NO fade!)
      initial={
        direction >= 0
          ? { clipPath: 'circle(10% at 50% 48%)' }
          : { x: '-100vw' }
      }
      animate={{ clipPath: 'circle(160% at 50% 48%)', x: 0 }}
      exit={
        direction >= 0
          ? { x: '-100vw' }
          : { clipPath: 'circle(10% at 50% 48%)' }
      }
      transition={{ duration: 1.18, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[#090807] text-white select-none"
    >
      {/* Dramatic Radial Champagne Spotlight & Rotating Rays */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 36% 50%, rgba(245, 158, 11, 0.24) 0%, rgba(180, 83, 9, 0.08) 38%, rgba(9, 8, 7, 1) 75%)',
        }}
      />
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 50, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute -left-40 top-1/2 h-[900px] w-[900px] -translate-y-1/2 opacity-[0.07]"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, #fbbf24 0deg 8deg, transparent 8deg 24deg)',
          maskImage: 'radial-gradient(circle, black 0%, transparent 65%)',
          WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 65%)',
        }}
      />

      {/* Top Question Banner */}
      <header className="relative z-30 flex items-center justify-between px-6 pt-5 sm:px-12 sm:pt-7">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            AWARD {String(question.index).padStart(2, '0')} / {String(totalQuestions).padStart(2, '0')}
          </span>
          <span className="hidden sm:inline text-sm text-stone-300 font-medium">
            {question.emoji} {question.title}
          </span>
        </div>

        <div className="rounded-full border border-white/15 bg-white/5 px-4 py-1 font-mono-tabular text-xs text-stone-300">
          {marginBadge}
        </div>
      </header>

      {/* Main Winner Showcase */}
      <main className="relative z-20 mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-6 sm:px-12">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left: Hero Winner Portrait(s) */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <div
              className={`relative flex items-center justify-center ${
                question.isTie ? 'gap-4' : ''
              }`}
            >
              <motion.div
                initial={{ scale: 0.7 }}
                animate={{ scale: [0.95, 1.06, 0.98] }}
                transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-6 rounded-3xl bg-gradient-to-tr from-amber-500/30 via-yellow-300/15 to-orange-500/25 blur-2xl"
              />

              {question.winners.map((winner, wIdx) => {
                const realUrl = resolvePersonRealPhoto(winner.id, winner.name, media);
                const caricUrl = resolvePersonCaricPhoto(winner.id, winner.name, media);
                const hasBoth = Boolean(realUrl && caricUrl && !question.isTie);
                const primaryUrl = realUrl ?? caricUrl;
                return (
                  <div key={winner.id} className="relative flex items-center">
                    <motion.div
                      layoutId={wIdx === 0 ? `winner-hero-${question.id}` : undefined}
                      animate={{
                        rotate: question.isTie ? (wIdx === 0 ? -2 : 2) : hasBoth ? -2 : 0,
                      }}
                      transition={{ type: 'spring', stiffness: 115, damping: 20, mass: 1.1 }}
                      className={`relative z-10 overflow-hidden rounded-2xl border-2 border-amber-300/70 bg-stone-900 shadow-[0_30px_80px_-10px_rgba(245,158,11,0.35)] ${
                        question.isTie
                          ? 'h-[230px] w-[165px] sm:h-[310px] sm:w-[220px]'
                          : hasBoth
                          ? 'h-[250px] w-[190px] sm:h-[350px] sm:w-[260px]'
                          : 'h-[260px] w-[200px] sm:h-[380px] sm:w-[290px]'
                      }`}
                    >
                      <PersonAvatar
                        personId={winner.id}
                        name={winner.name}
                        photoUrl={primaryUrl}
                        className="h-full w-full"
                        initialsClassName={question.isTie ? 'text-4xl' : 'text-6xl'}
                      />

                      <div className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-950 shadow-lg">
                        <Crown className="h-3 w-3" />
                        <span>{question.isTie ? 'Co-Winner' : 'Winner'}</span>
                      </div>

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent flex items-end p-4">
                        <span className="font-serif-editorial text-lg font-semibold text-amber-100">
                          {winner.name}
                        </span>
                      </div>
                    </motion.div>

                    {hasBoth && caricUrl && (
                      <motion.div
                        initial={{ scale: 0.5, x: -50, rotate: -6 }}
                        animate={{ scale: 1, x: 0, rotate: 4 }}
                        transition={{
                          type: 'spring',
                          stiffness: 115,
                          damping: 20,
                          delay: 0.28,
                        }}
                        className="-ml-10 mt-10 relative z-20 h-[210px] w-[155px] sm:h-[290px] sm:w-[215px] overflow-hidden rounded-2xl border-2 border-amber-200/60 bg-stone-900 shadow-2xl"
                      >
                        <PersonAvatar
                          personId={winner.id}
                          name={winner.name}
                          photoUrl={caricUrl}
                          className="h-full w-full"
                        />
                        <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-stone-950/85 px-2.5 py-0.5 font-mono-tabular text-[9px] font-bold uppercase tracking-wider text-amber-200">
                          CARICATURE
                        </div>
                      </motion.div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Question + Dramatic Name + Animated Percentage + Podium */}
          <motion.div
            initial={{ x: 55 }}
            animate={{ x: 0 }}
            transition={{ duration: 0.95, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 flex flex-col items-start text-left"
          >
            <div className="inline-flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.24em] text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{question.isTie ? 'It’s a Tie! • 2026 Co-Winners' : '2026 Award Winner'}</span>
            </div>

            <p className="mt-2 text-sm sm:text-base text-stone-400">
              {question.emoji} <span className="text-stone-200 font-medium">{question.title}</span>
              {question.subtitle ? ` — ${question.subtitle}` : ''}
            </p>

            <h1 className="mt-2 font-serif-editorial text-4xl sm:text-6xl font-bold leading-[1.02] tracking-tight text-white">
              {question.winners.map((w) => w.name).join(' & ')}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-4">
              <span className="font-condensed text-5xl sm:text-7xl tracking-tight text-amber-300">
                {displayPct.toFixed(1)}%
              </span>
              <div className="flex flex-col">
                <span className="font-mono-tabular text-sm font-semibold text-white">
                  {question.winners[0].votes} of {question.totalVotes} votes
                  {question.isTie ? ' each' : ''}
                </span>
                <span className="font-mono-tabular text-xs text-stone-400">
                  Out of {question.totalUniqueNominees} nominated teammates
                </span>
              </div>
            </div>

            <div className="mt-6 w-full max-w-xl rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
              <div className="mb-2.5 flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-stone-400">
                <span>Result Breakdown</span>
                <span>{question.totalVotes} Total Votes</span>
              </div>

              <div className="space-y-2.5">
                {podium.map((nom, idx) => {
                  const pUrl =
                    resolvePersonRealPhoto(nom.id, nom.name, media) ??
                    resolvePersonCaricPhoto(nom.id, nom.name, media);
                  const displayRank = nom.isWinner
                    ? 1
                    : idx + 1 - Math.max(0, question.winners.length - 1);
                  return (
                    <div key={nom.id} className="flex items-center gap-3">
                      <span className="w-5 font-mono-tabular text-xs text-stone-400">
                        #{displayRank}
                      </span>
                      <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full ring-1 ring-white/20">
                        <PersonAvatar
                          personId={nom.id}
                          name={nom.name}
                          photoUrl={pUrl}
                          className="h-full w-full"
                          initialsClassName="text-[10px]"
                          showGrain={false}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`truncate font-medium ${
                              nom.isWinner ? 'text-amber-200 font-semibold' : 'text-stone-300'
                            }`}
                          >
                            {nom.name}
                          </span>
                          <span className="ml-2 shrink-0 font-mono-tabular text-stone-300">
                            {nom.votes} ({nom.percentage.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, nom.percentage)}%` }}
                            transition={{ duration: 1.15, delay: 0.3 + idx * 0.1, ease: 'easeOut' }}
                            className={`h-full rounded-full ${
                              nom.isWinner
                                ? 'bg-gradient-to-r from-amber-400 to-yellow-200'
                                : 'bg-stone-500/70'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Bottom Controls */}
      <footer className="relative z-30 flex items-center justify-center gap-3 pb-20 sm:pb-24 px-6">
        <button
          onClick={onPrev}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-300 backdrop-blur-md transition hover:border-white/35 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Nominees</span>
        </button>

        <button
          onClick={onNext}
          className={`group inline-flex items-center gap-2.5 rounded-full px-7 py-2.5 text-xs sm:text-sm font-semibold tracking-wide shadow-xl transition hover:scale-[1.03] cursor-pointer ${
            videoUrl
              ? 'bg-gradient-to-r from-amber-300 to-yellow-200 text-stone-950 shadow-amber-500/20'
              : 'bg-white text-stone-950 hover:bg-amber-200'
          }`}
        >
          {videoUrl ? (
            <>
              <Play className="h-4 w-4 fill-current" />
              <span>Play Winner Video</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </>
          ) : (
            <>
              <span>{isLastQuestion ? 'Recap & Credits' : 'Next Question'}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </>
          )}
        </button>
      </footer>
    </motion.div>
  );
};
