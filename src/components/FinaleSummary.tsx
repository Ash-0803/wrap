import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Crown, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { AwardsDataset } from '../types/awards';
import { resolvePersonPhoto, type RuntimeMediaState } from '../utils/mediaLoader';
import { PersonAvatar } from './PersonAvatar';

interface FinaleSummaryProps {
  data: AwardsDataset;
  media: RuntimeMediaState;
  onJumpToQuestion: (index: number) => void;
  onRestart: () => void;
  onOpenCredits: () => void;
  onPrev: () => void;
}

export const FinaleSummary: React.FC<FinaleSummaryProps> = ({
  data,
  media,
  onJumpToQuestion,
  onRestart,
  onOpenCredits,
  onPrev,
}) => {
  const topWinners = data.people.filter((p) => p.winsCount > 0).slice(0, 6);

  return (
    <motion.div
      initial={{ clipPath: 'circle(8% at 50% 50%)', scale: 0.94 }}
      animate={{ clipPath: 'circle(155% at 50% 50%)', scale: 1 }}
      exit={{ x: '100vw' }}
      transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#0A0908] text-white select-none"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 10%, rgba(245, 158, 11, 0.18) 0%, rgba(10, 9, 8, 1) 60%)',
        }}
      />

      {/* Scrollable Inner Gallery */}
      <div className="relative z-10 flex-1 overflow-y-auto px-6 pt-8 pb-28 sm:px-12">
        <div className="mx-auto max-w-6xl">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1 font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>JAYPEE WRAPPED 2026 • HALL OF FAME</span>
            </span>

            <h1 className="mt-4 font-condensed text-5xl uppercase tracking-tight text-white sm:text-7xl">
              THAT’S A WRAP, TEAM!
            </h1>
            <p className="mt-2 font-serif-editorial text-2xl italic text-stone-300">
              All {data.totalQuestions} awards & {data.totalResponses} voices of 2026
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={onPrev}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-300 transition hover:border-white/35 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Recap</span>
              </button>
              <button
                onClick={onRestart}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-950 transition hover:bg-amber-200 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Replay from Start</span>
              </button>
              <button
                onClick={onOpenCredits}
                className="group inline-flex items-center gap-2 rounded-full border border-orange-400/50 bg-orange-500/20 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-orange-200 transition hover:border-orange-300 hover:bg-orange-500 hover:text-white cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Shinobi Credits</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          {/* Most Awarded Champions */}
          <section className="mt-10">
            <div className="mb-4 flex items-center gap-2 font-mono-tabular text-xs uppercase tracking-[0.2em] text-amber-300">
              <Crown className="h-4 w-4" />
              <span>Top Award Collectors</span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {topWinners.map((person, idx) => {
                const photoUrl = resolvePersonPhoto(person.id, person.name, media);
                return (
                  <div
                    key={person.id}
                    className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-center"
                  >
                    <div className="relative h-20 w-20 overflow-hidden rounded-full border-2 border-amber-300/60">
                      <PersonAvatar
                        personId={person.id}
                        name={person.name}
                        photoUrl={photoUrl}
                        className="h-full w-full"
                        initialsClassName="text-xl"
                      />
                    </div>
                    <span className="mt-2 font-mono-tabular text-[10px] uppercase tracking-widest text-amber-300">
                      #{idx + 1} • {person.winsCount} {person.winsCount === 1 ? 'Win' : 'Wins'}
                    </span>
                    <span className="mt-0.5 text-sm font-semibold text-white line-clamp-1">
                      {person.name}
                    </span>
                    <span className="text-[11px] text-stone-400">
                      {person.totalVotesReceived} total votes
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* All 30 Awards Grid */}
          <section className="mt-10">
            <div className="mb-4 flex items-center gap-2 font-mono-tabular text-xs uppercase tracking-[0.2em] text-stone-400">
              <Trophy className="h-4 w-4 text-amber-300" />
              <span>All 30 Award Winners — Click any card to revisit</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.questions.map((q, idx) => {
                const w = q.winners[0];
                const photoUrl = resolvePersonPhoto(w.id, w.name, media);
                return (
                  <button
                    key={q.id}
                    onClick={() => onJumpToQuestion(idx)}
                    className="group flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-left transition hover:border-amber-300/50 hover:bg-white/[0.08] cursor-pointer"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15">
                      <PersonAvatar
                        personId={w.id}
                        name={w.name}
                        photoUrl={photoUrl}
                        className="h-full w-full"
                        initialsClassName="text-base"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-amber-300">
                          {q.emoji} Q{String(q.index).padStart(2, '0')}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-200">
                          {w.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <p className="truncate text-xs text-stone-400">{q.title}</p>
                      <p className="mt-0.5 truncate font-serif-editorial text-lg font-semibold text-white group-hover:text-amber-200">
                        {q.winners.map((win) => win.name).join(' & ')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </motion.div>
  );
};
