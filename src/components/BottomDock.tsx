import React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Grid, Settings2 } from 'lucide-react';
import type { Stage } from '../types/awards';

interface BottomDockProps {
  stage: Stage;
  currentIndex: number;
  totalQuestions: number;
  hasVideo: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSetStage: (stage: Stage) => void;
  onOpenGrid: () => void;
  onOpenSettings: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  stage,
  currentIndex,
  totalQuestions,
  hasVideo,
  onPrev,
  onNext,
  onSetStage,
  onOpenGrid,
  onOpenSettings,
}) => {
  if (stage === 'home') return null;

  const isLight =
    stage === 'question' ||
    stage === 'nominees' ||
    stage === 'nominee_stats' ||
    stage === 'credits';

  const stageItems: { key: Stage; label: string }[] = [
    { key: 'home', label: 'SPIRAL' },
    { key: 'question', label: 'QUESTION' },
    { key: 'nominees', label: 'NOMINEES' },
    { key: 'winner', label: 'WINNER' },
  ];
  if (hasVideo || stage === 'video') {
    stageItems.push({ key: 'video', label: 'VIDEO' });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Bottom-left Farline-style SETTINGS pill */}
      <div className="pointer-events-none fixed bottom-5 left-5 z-50 hidden sm:flex items-center gap-2 sm:bottom-6 sm:left-8">
        <button
          onClick={onOpenSettings}
          className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border px-4 py-2 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] backdrop-blur-md transition cursor-pointer ${
            isLight
              ? 'border-stone-200 bg-white/90 text-stone-700 shadow-[0_6px_20px_rgba(0,0,0,0.06)] hover:border-stone-400 hover:text-stone-950'
              : 'border-white/15 bg-white/10 text-stone-200 shadow-lg hover:border-white/35 hover:bg-white/15 hover:text-white'
          }`}
        >
          <Settings2 className="h-3.5 w-3.5" />
          <span>SETTINGS</span>
        </button>
      </div>

      {/* Bottom-center Farline-style Frosted Floating Nav Dock */}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 sm:bottom-6">
        <nav
          className={`pointer-events-auto flex items-center gap-1 rounded-full border p-1 backdrop-blur-xl transition-colors ${
            isLight
              ? 'border-stone-200/90 bg-white/85 shadow-[0_12px_35px_rgba(24,20,16,0.10)]'
              : 'border-white/15 bg-stone-950/80 shadow-[0_12px_35px_rgba(0,0,0,0.55)]'
          }`}
        >
          <button
            onClick={onPrev}
            title="Previous (Left Arrow)"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
              isLight
                ? 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                : 'text-stone-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {stage !== 'finale' &&
            stage !== 'recap' &&
            stage !== 'credits' &&
            stageItems.map((item) => {
              const active =
                stage === item.key ||
                (item.key === 'nominees' && stage === 'nominee_stats');
              return (
                <button
                  key={item.key}
                  onClick={() => onSetStage(item.key)}
                  className={`rounded-full px-3 py-1.5 font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] transition cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-stone-950 text-white shadow-sm'
                        : 'bg-white text-stone-950 shadow-sm'
                      : isLight
                      ? 'text-stone-500 hover:text-stone-950'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

          {(stage === 'recap' || stage === 'finale' || stage === 'credits') && (
            <>
              <button
                onClick={() => onSetStage('home')}
                className={`rounded-full px-3 py-1.5 font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] transition cursor-pointer ${
                  isLight ? 'text-stone-500 hover:text-stone-950' : 'text-stone-400 hover:text-white'
                }`}
              >
                SPIRAL
              </button>
              <button
                onClick={() => onSetStage('recap')}
                className={`rounded-full px-3 py-1.5 font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] transition cursor-pointer ${
                  stage === 'recap'
                    ? 'bg-white text-stone-950 shadow-sm'
                    : isLight
                    ? 'text-stone-500 hover:text-stone-950'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                RECAP
              </button>
              <button
                onClick={() => onSetStage('finale')}
                className={`rounded-full px-3 py-1.5 font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] transition cursor-pointer ${
                  stage === 'finale'
                    ? 'bg-white text-stone-950 shadow-sm'
                    : isLight
                    ? 'text-stone-500 hover:text-stone-950'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                FINALE
              </button>
              <button
                onClick={() => onSetStage('credits')}
                className={`rounded-full px-3 py-1.5 font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] transition cursor-pointer ${
                  stage === 'credits'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : isLight
                    ? 'text-orange-700 hover:text-orange-950'
                    : 'text-orange-300/85 hover:text-orange-200'
                }`}
              >
                CREDITS
              </button>
            </>
          )}

          <button
            onClick={onOpenGrid}
            title="All 30 Questions (G)"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-mono-tabular text-[10px] font-medium transition cursor-pointer ${
              isLight
                ? 'text-stone-500 hover:bg-stone-100 hover:text-stone-950'
                : 'text-stone-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {String(currentIndex + 1).padStart(2, '0')}/{totalQuestions}
            </span>
          </button>

          <button
            onClick={onNext}
            title="Next (Right Arrow)"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
              isLight
                ? 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                : 'text-stone-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      </div>

      {/* Bottom-right quick keyboard hint */}
      <div className="pointer-events-none fixed bottom-6 right-8 z-40 hidden xl:flex items-center gap-2 font-mono-tabular text-[10px] tracking-[0.16em]">
        <span className={isLight ? 'text-stone-400' : 'text-stone-500'}>
          ← → NAVIGATE &nbsp;•&nbsp; G ALL 30
        </span>
      </div>
    </motion.div>
  );
};
