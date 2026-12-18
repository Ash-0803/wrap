import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup } from 'framer-motion';
import { AWARDS_DATA, getSequentialNomineesFromLast } from './data/awardsData';
import type { PresentationSettings, Stage } from './types/awards';
import {
  loadSavedMap,
  resolveQuestionVideo,
  saveMap,
  STORAGE_CARIC_MAP_KEY,
  STORAGE_PHOTO_MAP_KEY,
  type MediaFileEntry,
  type RuntimeMediaState,
} from './utils/mediaLoader';
import { SpiralHome } from './components/SpiralHome';
import { FarlineQuestion } from './components/FarlineQuestion';
import { LensBloomNominees } from './components/LensBloomNominees';
import { NomineeStats } from './components/NomineeStats';
import { WinnerReveal } from './components/WinnerReveal';
import { WinnerVideoStage } from './components/WinnerVideoStage';
import { RecapCreditsStage } from './components/RecapCreditsStage';
import { FinaleSummary } from './components/FinaleSummary';
import { NarutoCreditsStage } from './components/NarutoCreditsStage';
import { BottomDock } from './components/BottomDock';
import { SettingsModal } from './components/SettingsModal';
import { QuestionGridDrawer } from './components/QuestionGridDrawer';

export function App() {
  const [stage, setStage] = useState<Stage>('home');
  const [prevStage, setPrevStage] = useState<Stage>('home');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [nomineeStepIndex, setNomineeStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isDetaching, setIsDetaching] = useState(false);
  const detachTimerRef = useRef<number | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGridOpen, setIsGridOpen] = useState(false);

  const [settings, setSettings] = useState<PresentationSettings>({
    enableConfetti: true,
    autoAdvanceVideo: false,
  });

  const [media, setMedia] = useState<RuntimeMediaState>(() => ({
    photoMap: loadSavedMap(STORAGE_PHOTO_MAP_KEY),
    caricMap: loadSavedMap(STORAGE_CARIC_MAP_KEY),
    videoMap: {},
    uploadedPhotos: [],
    uploadedCarics: [],
    uploadedVideos: [],
  }));

  const currentQuestion = AWARDS_DATA.questions[questionIndex];
  const isLastQuestion = questionIndex >= AWARDS_DATA.questions.length - 1;

  const nomineesRun = useMemo(
    () => getSequentialNomineesFromLast(currentQuestion),
    [currentQuestion]
  );

  const currentNominee =
    nomineesRun[Math.min(nomineeStepIndex, nomineesRun.length - 1)];

  const currentVideoUrl = useMemo(() => {
    if (!currentQuestion) return null;
    return resolveQuestionVideo(
      currentQuestion.id,
      currentQuestion.index,
      currentQuestion.winners.map((w) => w.id),
      media
    );
  }, [currentQuestion, media]);

  const firstWinnerRunIndex = useMemo(() => {
    const idx = nomineesRun.findIndex((n) => n.isWinner);
    return idx === -1 ? nomineesRun.length - 1 : idx;
  }, [nomineesRun]);

  const transitionTo = useCallback(
    (nextStage: Stage, nextDir = 1) => {
      setPrevStage(stage);
      setDirection(nextDir);
      setStage(nextStage);
    },
    [stage]
  );

  // Triggers the wooden clothespin unclip + wire twang + zoom-in handoff into Nominees
  const triggerDetachReveal = useCallback(() => {
    if (isDetaching) return;
    setIsDetaching(true);
    if (detachTimerRef.current) window.clearTimeout(detachTimerRef.current);
    detachTimerRef.current = window.setTimeout(() => {
      setNomineeStepIndex(0);
      transitionTo('nominees', 1);
    }, 560);
  }, [isDetaching, transitionTo]);

  useEffect(() => {
    if (stage !== 'question' && isDetaching) {
      setIsDetaching(false);
    }
  }, [stage, isDetaching]);

  useEffect(() => {
    return () => {
      if (detachTimerRef.current) window.clearTimeout(detachTimerRef.current);
    };
  }, []);

  const goNext = useCallback(() => {
    if (isDetaching) return;
    if (stage === 'home') {
      setQuestionIndex(0);
      setNomineeStepIndex(0);
      transitionTo('question', 1);
      return;
    }
    if (stage === 'question') {
      triggerDetachReveal();
      return;
    }
    if (stage === 'nominees') {
      if (currentNominee?.isWinner) {
        transitionTo('winner', 1);
      } else {
        transitionTo('nominee_stats', 1);
      }
      return;
    }
    if (stage === 'nominee_stats') {
      const nextStep = nomineeStepIndex + 1;
      if (nextStep < nomineesRun.length) {
        setNomineeStepIndex(nextStep);
        transitionTo('nominees', 1);
      } else {
        transitionTo('winner', 1);
      }
      return;
    }
    if (stage === 'winner') {
      if (currentVideoUrl) {
        transitionTo('video', 1);
      } else if (!isLastQuestion) {
        setQuestionIndex((i) => i + 1);
        setNomineeStepIndex(0);
        transitionTo('question', 1);
      } else {
        transitionTo('recap', 1);
      }
      return;
    }
    if (stage === 'video') {
      if (!isLastQuestion) {
        setQuestionIndex((i) => i + 1);
        setNomineeStepIndex(0);
        transitionTo('question', 1);
      } else {
        transitionTo('recap', 1);
      }
      return;
    }
    if (stage === 'recap') {
      transitionTo('finale', 1);
      return;
    }
    if (stage === 'finale') {
      transitionTo('credits', 1);
    }
  }, [
    isDetaching,
    stage,
    currentNominee,
    nomineeStepIndex,
    nomineesRun.length,
    currentVideoUrl,
    isLastQuestion,
    transitionTo,
    triggerDetachReveal,
  ]);

  const goPrev = useCallback(() => {
    if (isDetaching || stage === 'home') return;
    if (stage === 'question') {
      if (questionIndex === 0) {
        transitionTo('home', -1);
      } else {
        const prevQ = AWARDS_DATA.questions[questionIndex - 1];
        const prevVid = resolveQuestionVideo(
          prevQ.id,
          prevQ.index,
          prevQ.winners.map((w) => w.id),
          media
        );
        setQuestionIndex((i) => i - 1);
        transitionTo(prevVid ? 'video' : 'winner', -1);
      }
      return;
    }
    if (stage === 'nominees') {
      if (nomineeStepIndex === 0) {
        transitionTo('question', -1);
      } else {
        setNomineeStepIndex((s) => s - 1);
        transitionTo('nominee_stats', -1);
      }
      return;
    }
    if (stage === 'nominee_stats') {
      transitionTo('nominees', -1);
      return;
    }
    if (stage === 'winner') {
      setNomineeStepIndex(firstWinnerRunIndex);
      transitionTo('nominees', -1);
      return;
    }
    if (stage === 'video') {
      transitionTo('winner', -1);
      return;
    }
    if (stage === 'recap') {
      const lastIdx = AWARDS_DATA.questions.length - 1;
      const lastQ = AWARDS_DATA.questions[lastIdx];
      const lastVid = resolveQuestionVideo(
        lastQ.id,
        lastQ.index,
        lastQ.winners.map((w) => w.id),
        media
      );
      setQuestionIndex(lastIdx);
      transitionTo(lastVid ? 'video' : 'winner', -1);
      return;
    }
    if (stage === 'finale') {
      transitionTo('recap', -1);
      return;
    }
    if (stage === 'credits') {
      transitionTo('finale', -1);
    }
  }, [
    isDetaching,
    stage,
    questionIndex,
    nomineeStepIndex,
    firstWinnerRunIndex,
    media,
    transitionTo,
  ]);

  const jumpToQuestion = useCallback(
    (idx: number) => {
      const dir = idx >= questionIndex ? 1 : -1;
      setQuestionIndex(idx);
      setNomineeStepIndex(0);
      transitionTo('question', dir);
    },
    [questionIndex, transitionTo]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.key === 'Escape') {
        if (isSettingsOpen) setIsSettingsOpen(false);
        if (isGridOpen) setIsGridOpen(false);
        return;
      }

      if (isSettingsOpen || isGridOpen) return;

      if (e.key === 'ArrowRight') {
        if (stage === 'home') return;
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (
        (e.key === ' ' || e.key === 'Enter') &&
        stage !== 'home' &&
        stage !== 'video' &&
        stage !== 'recap' &&
        stage !== 'finale' &&
        stage !== 'credits'
      ) {
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        goNext();
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setIsGridOpen((v) => !v);
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setIsSettingsOpen((v) => !v);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, stage, isSettingsOpen, isGridOpen]);

  const handleAssignRealPhoto = (personId: string, filenameOrUrl: string) => {
    setMedia((prev) => {
      const nextMap = { ...prev.photoMap, [personId]: filenameOrUrl };
      saveMap(STORAGE_PHOTO_MAP_KEY, nextMap);
      return { ...prev, photoMap: nextMap };
    });
  };

  const handleAssignCaricPhoto = (personId: string, filenameOrUrl: string) => {
    setMedia((prev) => {
      const nextMap = { ...prev.caricMap, [personId]: filenameOrUrl };
      saveMap(STORAGE_CARIC_MAP_KEY, nextMap);
      return { ...prev, caricMap: nextMap };
    });
  };

  const handleClearPhoto = (personId: string) => {
    setMedia((prev) => {
      const nextPhotoMap = { ...prev.photoMap };
      const nextCaricMap = { ...prev.caricMap };
      delete nextPhotoMap[personId];
      delete nextCaricMap[personId];
      saveMap(STORAGE_PHOTO_MAP_KEY, nextPhotoMap);
      saveMap(STORAGE_CARIC_MAP_KEY, nextCaricMap);
      return { ...prev, photoMap: nextPhotoMap, caricMap: nextCaricMap };
    });
  };

  const handleResetPhotoMap = () => {
    saveMap(STORAGE_PHOTO_MAP_KEY, {});
    saveMap(STORAGE_CARIC_MAP_KEY, {});
    setMedia((prev) => ({ ...prev, photoMap: {}, caricMap: {} }));
  };

  const handleUploadMediaFiles = (
    realPhotos: MediaFileEntry[],
    caricPhotos: MediaFileEntry[],
    videos: MediaFileEntry[]
  ) => {
    setMedia((prev) => ({
      ...prev,
      uploadedPhotos: [...realPhotos, ...prev.uploadedPhotos],
      uploadedCarics: [...caricPhotos, ...prev.uploadedCarics],
      uploadedVideos: [...videos, ...prev.uploadedVideos],
    }));
  };

  const handleAssignVideo = (questionId: string, urlOrFilename: string) => {
    setMedia((prev) => ({
      ...prev,
      videoMap: { ...prev.videoMap, [questionId]: urlOrFilename },
    }));
  };

  return (
    <LayoutGroup>
      <div className="relative h-screen w-screen overflow-hidden bg-black">
        {/* Sync AnimatePresence so outgoing & incoming stages animate together with zero fade gap */}
        <AnimatePresence
          initial={false}
          custom={{ direction, nextStage: stage }}
        >
          {stage === 'home' && (
            <SpiralHome
              key="spiral-home"
              fromStage={prevStage}
              onStart={() => {
                setQuestionIndex(0);
                setNomineeStepIndex(0);
                transitionTo('question', 1);
              }}
              onOpenSettings={() => setIsSettingsOpen(true)}
              isModalOpen={isSettingsOpen || isGridOpen}
            />
          )}

          {stage === 'question' && (
            <FarlineQuestion
              key="farline-question"
              questions={AWARDS_DATA.questions}
              currentIndex={questionIndex}
              direction={direction}
              fromHome={prevStage === 'home'}
              isDetaching={isDetaching}
              onRevealNominees={triggerDetachReveal}
              onPrev={goPrev}
              onJumpToQuestion={jumpToQuestion}
              onGoHome={() => transitionTo('home', -1)}
            />
          )}

          {stage === 'nominees' && currentNominee && (
            <LensBloomNominees
              key={`lensbloom-${currentQuestion.id}-${currentNominee.id}`}
              question={currentQuestion}
              totalQuestions={AWARDS_DATA.totalQuestions}
              nominee={currentNominee}
              totalNomineesInRun={nomineesRun.length}
              fromQuestion={prevStage === 'question'}
              direction={direction}
              media={media}
              onNextStats={goNext}
              onPrev={goPrev}
            />
          )}

          {stage === 'nominee_stats' && currentNominee && (
            <NomineeStats
              key={`stats-${currentQuestion.id}-${currentNominee.id}`}
              question={currentQuestion}
              totalQuestions={AWARDS_DATA.totalQuestions}
              nominee={currentNominee}
              totalNomineesInRun={nomineesRun.length}
              isLastNomineeBeforeWinner={
                nomineeStepIndex + 1 >= nomineesRun.length
              }
              direction={direction}
              media={media}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}

          {stage === 'winner' && (
            <WinnerReveal
              key={`winner-${currentQuestion.id}`}
              question={currentQuestion}
              totalQuestions={AWARDS_DATA.totalQuestions}
              media={media}
              videoUrl={currentVideoUrl}
              enableConfetti={settings.enableConfetti}
              isLastQuestion={isLastQuestion}
              direction={direction}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}

          {stage === 'video' && currentVideoUrl && (
            <WinnerVideoStage
              key={`video-${currentQuestion.id}`}
              question={currentQuestion}
              totalQuestions={AWARDS_DATA.totalQuestions}
              videoUrl={currentVideoUrl}
              autoAdvance={settings.autoAdvanceVideo}
              isLastQuestion={isLastQuestion}
              direction={direction}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}

          {stage === 'recap' && (
            <RecapCreditsStage
              key="recap-credits"
              data={AWARDS_DATA}
              direction={direction}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}

          {stage === 'finale' && (
            <FinaleSummary
              key="finale"
              data={AWARDS_DATA}
              media={media}
              onJumpToQuestion={jumpToQuestion}
              onRestart={() => {
                setQuestionIndex(0);
                setNomineeStepIndex(0);
                transitionTo('home', -1);
              }}
              onOpenCredits={() => transitionTo('credits', 1)}
              onPrev={goPrev}
            />
          )}

          {stage === 'credits' && (
            <NarutoCreditsStage
              key="naruto-credits"
              data={AWARDS_DATA}
              media={media}
              direction={direction}
              onPrev={goPrev}
              onRestart={() => {
                setQuestionIndex(0);
                setNomineeStepIndex(0);
                transitionTo('home', -1);
              }}
            />
          )}
        </AnimatePresence>

        <BottomDock
          stage={stage}
          currentIndex={questionIndex}
          totalQuestions={AWARDS_DATA.totalQuestions}
          hasVideo={Boolean(currentVideoUrl)}
          onPrev={goPrev}
          onNext={goNext}
          onSetStage={(nextStage) => {
            if (nextStage === 'nominees') setNomineeStepIndex(0);
            const nextDir =
              nextStage === 'home' || (stage === 'finale' && nextStage === 'recap')
                ? -1
                : 1;
            transitionTo(nextStage, nextDir);
          }}
          onOpenGrid={() => setIsGridOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        <QuestionGridDrawer
          isOpen={isGridOpen}
          onClose={() => setIsGridOpen(false)}
          questions={AWARDS_DATA.questions}
          currentIndex={questionIndex}
          onSelectQuestion={jumpToQuestion}
        />

        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          media={media}
          settings={settings}
          onUpdateSettings={setSettings}
          onAssignRealPhoto={handleAssignRealPhoto}
          onAssignCaricPhoto={handleAssignCaricPhoto}
          onClearPhoto={handleClearPhoto}
          onResetPhotoMap={handleResetPhotoMap}
          onUploadMediaFiles={handleUploadMediaFiles}
          onAssignVideo={handleAssignVideo}
        />
      </div>
    </LayoutGroup>
  );
}

export default App;
