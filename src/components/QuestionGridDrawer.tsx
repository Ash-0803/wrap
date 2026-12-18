import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import type { Question } from '../types/awards';

interface QuestionGridDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  currentIndex: number;
  onSelectQuestion: (index: number) => void;
}

export const QuestionGridDrawer: React.FC<QuestionGridDrawerProps> = ({
  isOpen,
  onClose,
  questions,
  currentIndex,
  onSelectQuestion,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center bg-black/65 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-[#FAF9F6] text-stone-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
              <div>
                <h2 className="font-serif-editorial text-2xl font-bold text-stone-950">
                  All 30 Award Categories
                </h2>
                <p className="text-xs text-stone-500">
                  Jump directly to any question screen
                </p>
              </div>
              <button
                onClick={onClose}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-6 sm:grid-cols-2 lg:grid-cols-3">
              {questions.map((q, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      onSelectQuestion(idx);
                      onClose();
                    }}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                      isActive
                        ? 'border-stone-950 bg-stone-950 text-white shadow-md'
                        : 'border-stone-200 bg-white hover:border-stone-400'
                    }`}
                  >
                    <span className="text-2xl leading-none">{q.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <span
                        className={`font-mono-tabular text-[10px] uppercase tracking-wider ${
                          isActive ? 'text-amber-300' : 'text-stone-400'
                        }`}
                      >
                        Q{String(q.index).padStart(2, '0')} • {q.totalVotes} votes
                      </span>
                      <p className="mt-0.5 truncate text-xs font-semibold">
                        {q.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
