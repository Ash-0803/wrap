import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  Gauge,
  Image as ImageIcon,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AwardsDataset } from '../types/awards';
import { MEMORABLE_MOMENTS, type MemorableMomentItem } from '../utils/mediaLoader';
import WhirlCarousel, { type OpenCardState, type PosterItem } from './WhirlCarousel';

interface RecapCreditsStageProps {
  data: AwardsDataset;
  direction: number;
  onNext: () => void;
  onPrev: () => void;
}

function formatTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const RecapCreditsStage: React.FC<RecapCreditsStageProps> = ({
  data,
  direction,
  onNext,
  onPrev,
}) => {
  const [openCard, setOpenCard] = useState<OpenCardState | null>(null);
  const [closeSignal, setCloseSignal] = useState(0);
  const [showCreditsRoll, setShowCreditsRoll] = useState(false);
  const [rotationSpeed, setRotationSpeed] = useState(2.2);

  // Active video player state when a video card is opened in WhirlCarousel
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Credits roll auto-scroll state
  const creditsScrollRef = useRef<HTMLDivElement>(null);
  const [creditsScrolling, setCreditsScrolling] = useState(true);

  const carouselItems: PosterItem[] = useMemo(
    () =>
      MEMORABLE_MOMENTS.map((m) => ({
        image: m.kind === 'image' ? m.url : undefined,
        video: m.kind === 'video' ? m.url : undefined,
        kind: m.kind,
        title: m.title,
        offsetY: 0,
      })),
    []
  );

  const photoCount = useMemo(
    () => MEMORABLE_MOMENTS.filter((m) => m.kind === 'image').length,
    []
  );
  const videoCount = useMemo(
    () => MEMORABLE_MOMENTS.filter((m) => m.kind === 'video').length,
    []
  );

  const activeMoment: MemorableMomentItem | null =
    openCard !== null ? MEMORABLE_MOMENTS[openCard.index] ?? null : null;

  const isVideoOpen = Boolean(
    openCard?.settled && activeMoment && activeMoment.kind === 'video'
  );

  const handleOpenStateChange = useCallback((state: OpenCardState | null) => {
    setOpenCard(state);
  }, []);

  const triggerCloseCard = useCallback(() => {
    setCloseSignal((c) => c + 1);
  }, []);

  // Auto-play opened video (fallback to muted if browser blocks unmuted autoplay)
  useEffect(() => {
    if (!isVideoOpen || !activeMoment) {
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(true);
      setIsMuted(false);
      return;
    }
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    vid.muted = false;

    const start = async () => {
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
    start();
  }, [isVideoOpen, activeMoment]);

  // Smooth auto-scroll when the full Credits Roll overlay is open
  useEffect(() => {
    if (!showCreditsRoll || !creditsScrolling) return;
    const el = creditsScrollRef.current;
    if (!el) return;

    let rafId = 0;
    let last = performance.now();

    const stepScroll = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (el.scrollTop + el.clientHeight < el.scrollHeight - 2) {
        el.scrollTop += 46 * dt;
        rafId = requestAnimationFrame(stepScroll);
      } else {
        setCreditsScrolling(false);
      }
    };

    rafId = requestAnimationFrame(stepScroll);
    return () => cancelAnimationFrame(rafId);
  }, [showCreditsRoll, creditsScrolling]);

  // Close credits overlay on Escape when no card is open
  useEffect(() => {
    if (!showCreditsRoll) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreditsRoll(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreditsRoll]);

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

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vid = videoRef.current;
    if (!vid || !duration) return;
    const next = Number(e.target.value);
    vid.currentTime = next;
    setCurrentTime(next);
  };

  const topChampions = useMemo(
    () => data.people.filter((p) => p.winsCount > 0).slice(0, 6),
    [data.people]
  );

  const marqueeNames = useMemo(
    () => data.people.map((p) => p.name.toUpperCase()).join('  •  '),
    [data.people]
  );

  return (
    <motion.div
      initial={{ x: direction >= 0 ? '100vw' : '-100vw', opacity: 0.4 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: direction >= 0 ? '-100vw' : '100vw', opacity: 0.4 }}
      transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[#080706] text-white select-none film-grain"
    >
      {/* Warm Cinema Spotlight Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(245, 158, 11, 0.16) 0%, rgba(16, 12, 9, 0.92) 56%, rgba(6, 5, 4, 1) 100%)',
        }}
      />

      {/* Top Editorial Header */}
      <header className="relative z-30 flex items-start justify-between gap-4 px-6 pt-5 sm:px-12 sm:pt-7">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span className="font-mono-tabular text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200">
              JAYPEE WRAPPED 2026 • RECAP & CREDITS
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="font-condensed text-3xl sm:text-5xl uppercase tracking-tight text-white">
              MEMORABLE MOMENTS
            </h1>
            <p className="font-serif-editorial text-lg sm:text-xl italic text-stone-300">
              {photoCount} photos & {videoCount} videos — drag to spin, tap any card
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {/* Rotation Speed Control */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1.5 backdrop-blur-md">
            <Gauge className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span className="hidden md:inline font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-stone-300">
              Speed
            </span>
            <button
              type="button"
              onClick={() =>
                setRotationSpeed((s) => Math.max(0, Number((s - 0.5).toFixed(1))))
              }
              aria-label="Decrease rotation speed"
              title="Slower"
              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-stone-200 transition hover:bg-white/25 hover:text-white cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="range"
              min={0}
              max={8}
              step={0.2}
              value={rotationSpeed}
              onChange={(e) => setRotationSpeed(Number(e.target.value))}
              aria-label="Carousel rotation speed"
              className="h-1 w-16 sm:w-20 cursor-pointer accent-amber-300"
            />
            <button
              type="button"
              onClick={() =>
                setRotationSpeed((s) => Math.min(8, Number((s + 0.5).toFixed(1))))
              }
              aria-label="Increase rotation speed"
              title="Faster"
              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-stone-200 transition hover:bg-white/25 hover:text-white cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setRotationSpeed((s) => (s === 0 ? 2.2 : 0))}
              title={rotationSpeed === 0 ? 'Resume rotation' : 'Pause rotation'}
              className="min-w-[44px] rounded-full bg-black/35 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-amber-200 transition hover:bg-black/60 cursor-pointer"
            >
              {rotationSpeed === 0 ? 'PAUSE' : `${rotationSpeed.toFixed(1)}×`}
            </button>
          </div>

          <button
            onClick={() => {
              if (openCard) triggerCloseCard();
              setCreditsScrolling(true);
              setShowCreditsRoll(true);
            }}
            className="shrink-0 inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-amber-400/10 px-4 py-2 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-200 backdrop-blur-md transition hover:border-amber-300/70 hover:bg-amber-400/20 hover:text-white cursor-pointer"
          >
            <ScrollText className="h-3.5 w-3.5" />
            <span>Roll Credits</span>
          </button>
        </div>
      </header>

      {/* Main WebGL2 WhirlCarousel Stage */}
      <main className="relative z-20 flex-1 min-h-0 w-full">
        <WhirlCarousel
          images={carouselItems}
          background="transparent"
          cards={10}
          spacing={3}
          cardWidth={420}
          cardHeight={440}
          radius={12}
          motionBlur={5}
          speed={rotationSpeed}
          direction="left"
          entrance={{ animate: true, delay: 0.1, duration: 1.8 }}
          interaction={{
            drag: true,
            hoverSlow: 4,
            sensitivity: 2.5,
            tapOpen: true,
            openSize: 72,
            dim: 80,
          }}
          onOpenStateChange={handleOpenStateChange}
          closeSignal={closeSignal}
          style={{ width: '100%', height: '100%' }}
        />

        {/* Active Open Card Overlay (Video Player or Photo Caption) */}
        <AnimatePresence>
          {openCard?.settled && activeMoment && activeMoment.kind === 'video' && (
            <motion.div
              key={`video-overlay-${activeMoment.id}`}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              style={{
                width: Math.max(280, openCard.width),
                height: Math.max(200, openCard.height),
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-amber-300/35 bg-black shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
            >
              <video
                ref={videoRef}
                src={activeMoment.url}
                playsInline
                onClick={togglePlay}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onEnded={() => setIsPlaying(false)}
                className="h-full w-full bg-black object-contain cursor-pointer"
              />

              {/* Top-left title & Top-right close */}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/35 to-transparent px-4 pt-3 pb-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3 py-1 backdrop-blur-md">
                  <Film className="h-3.5 w-3.5 text-amber-300" />
                  <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-white">
                    {activeMoment.title}
                  </span>
                </div>
                <button
                  onClick={triggerCloseCard}
                  title="Close video (Esc)"
                  className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md transition hover:bg-white hover:text-stone-950 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Bottom Video Controls */}
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-4 pt-8 pb-3">
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={Math.min(currentTime, duration || 1)}
                  onChange={handleSeek}
                  className="h-1 w-full cursor-pointer accent-amber-300"
                />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={togglePlay}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 cursor-pointer"
                      title={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" />
                      )}
                    </button>
                    <button
                      onClick={toggleMute}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs text-stone-100 transition hover:bg-white/25 cursor-pointer"
                    >
                      {isMuted ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-amber-300" />
                          <span>Unmute</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Sound</span>
                        </>
                      )}
                    </button>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-stone-300">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>
              </div>
            </motion.div>
          )}

          {openCard?.settled && activeMoment && activeMoment.kind === 'image' && (
            <motion.div
              key={`photo-caption-${activeMoment.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-4"
            >
              <div className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-white/15 bg-black/75 px-4 py-1.5 backdrop-blur-xl shadow-xl">
                <ImageIcon className="h-3.5 w-3.5 text-amber-300" />
                <span className="text-xs font-semibold text-white">
                  {activeMoment.title}
                </span>
                <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-stone-400">
                  {openCard.index + 1} / {MEMORABLE_MOMENTS.length}
                </span>
                <button
                  onClick={triggerCloseCard}
                  className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-stone-300 transition hover:bg-white hover:text-stone-950 cursor-pointer"
                  title="Close (Esc)"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Ambient Credits Ticker + Bottom Action Buttons */}
      <footer className="relative z-30 flex flex-col items-center gap-3 px-6 pb-20 sm:pb-24">
        {/* Subtle Rolling Credits Marquee */}
        <div className="w-full max-w-4xl overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <motion.div
            animate={{ x: ['0%', '-50%'] }}
            transition={{ duration: 48, ease: 'linear', repeat: Infinity }}
            className="flex w-max whitespace-nowrap font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-stone-400/80"
          >
            <span className="pr-10">
              STARRING THE CLASS OF 2026 &nbsp;•&nbsp; {marqueeNames} &nbsp;•&nbsp;{' '}
              {data.totalResponses} VOICES &nbsp;•&nbsp; {data.totalQuestions} AWARDS &nbsp;•&nbsp;
            </span>
            <span className="pr-10" aria-hidden>
              STARRING THE CLASS OF 2026 &nbsp;•&nbsp; {marqueeNames} &nbsp;•&nbsp;{' '}
              {data.totalResponses} VOICES &nbsp;•&nbsp; {data.totalQuestions} AWARDS &nbsp;•&nbsp;
            </span>
          </motion.div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={onPrev}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-stone-300 backdrop-blur-md transition hover:border-white/35 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Q{data.totalQuestions}</span>
          </button>

          <button
            onClick={onNext}
            className="group inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-stone-950 shadow-xl transition hover:scale-[1.03] hover:bg-amber-200 cursor-pointer"
          >
            <Trophy className="h-4 w-4 text-amber-600" />
            <span>Hall of Fame</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
      </footer>

      {/* Full Cinematic End-Credits Roll Overlay */}
      <AnimatePresence>
        {showCreditsRoll && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={() => setShowCreditsRoll(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-lg"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex h-[78vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-amber-300/25 bg-[#0C0A09]/95 shadow-[0_30px_100px_rgba(0,0,0,0.9)]"
            >
              {/* Credits Top Bar */}
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
                <div className="flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-amber-300" />
                  <span className="font-mono-tabular text-xs font-semibold uppercase tracking-[0.2em] text-amber-200">
                    END CREDITS • 2026
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCreditsScrolling((s) => !s)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 font-mono-tabular text-[10px] uppercase tracking-wider text-stone-200 transition hover:bg-white/15 cursor-pointer"
                  >
                    {creditsScrolling ? (
                      <>
                        <Pause className="h-3 w-3" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" />
                        <span>Scroll</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => {
                      if (creditsScrollRef.current) {
                        creditsScrollRef.current.scrollTop = 0;
                      }
                      setCreditsScrolling(true);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-stone-300 transition hover:bg-white/15 hover:text-white cursor-pointer"
                    title="Restart Credits"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setShowCreditsRoll(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-stone-300 transition hover:bg-white hover:text-stone-950 cursor-pointer"
                    title="Close (Esc)"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrolling Credits Content */}
              <div
                ref={creditsScrollRef}
                onWheel={() => setCreditsScrolling(false)}
                onTouchStart={() => setCreditsScrolling(false)}
                className="no-scrollbar flex-1 overflow-y-auto px-8 py-12 text-center"
              >
                <div className="mx-auto max-w-lg space-y-12 pb-16">
                  <div>
                    <p className="font-mono-tabular text-[11px] uppercase tracking-[0.28em] text-amber-300">
                      A PRODUCTION OF MEMORIES
                    </p>
                    <h2 className="mt-2 font-condensed text-5xl uppercase tracking-tight text-white">
                      {data.eventTitle}
                    </h2>
                    <p className="mt-2 font-serif-editorial text-xl italic text-stone-400">
                      {data.totalQuestions} Awards • {data.totalResponses} Voices •{' '}
                      {MEMORABLE_MOMENTS.length} Captured Moments
                    </p>
                  </div>

                  <div>
                    <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-amber-300">
                      MOST AWARDED LEGENDS
                    </h3>
                    <div className="mt-4 space-y-2.5">
                      {topChampions.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between border-b border-white/5 pb-2 text-sm"
                        >
                          <span className="font-serif-editorial text-xl text-white">
                            {p.name}
                          </span>
                          <span className="font-mono-tabular text-xs text-amber-200">
                            {p.winsCount} {p.winsCount === 1 ? 'WIN' : 'WINS'} •{' '}
                            {p.totalVotesReceived} VOTES
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-amber-300">
                      FEATURING THE FULL CAST ({data.people.length})
                    </h3>
                    <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-2">
                      {data.people.map((person) => (
                        <div
                          key={person.id}
                          className="flex items-baseline justify-between gap-2 text-left"
                        >
                          <span className="truncate font-serif-editorial text-lg text-stone-100">
                            {person.name}
                          </span>
                          <span className="shrink-0 font-mono-tabular text-[10px] text-stone-400">
                            {person.nominationsCount} NOM
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-amber-300">
                      REEL & ARCHIVE MOMENTS ({MEMORABLE_MOMENTS.length})
                    </h3>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {MEMORABLE_MOMENTS.map((m) => (
                        <span
                          key={m.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-stone-300"
                        >
                          {m.kind === 'video' ? (
                            <Film className="h-3 w-3 text-amber-300" />
                          ) : (
                            <ImageIcon className="h-3 w-3 text-stone-400" />
                          )}
                          <span>{m.title}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6">
                    <p className="font-serif-editorial text-2xl italic text-amber-200">
                      Thank you for making 2026 unforgettable.
                    </p>
                    <p className="mt-2 font-mono-tabular text-[10px] uppercase tracking-[0.25em] text-stone-500">
                      FIN • JAYPEE WRAPPED 2026
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
