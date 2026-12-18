import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowLeft, RotateCcw, Sparkles } from 'lucide-react';
import type { AwardsDataset } from '../types/awards';
import type { RuntimeMediaState } from '../utils/mediaLoader';
import creditsPortrait from '../../assets/credits/Ashish-chaudhary.jpeg';
import narutoLogo from '../../assets/credits/naruto-logo.png';

interface NarutoCreditsStageProps {
  data: AwardsDataset;
  media: RuntimeMediaState;
  direction: number;
  onPrev: () => void;
  onRestart: () => void;
}

interface HobbyItem {
  id: string;
  icon: string;
  label: string;
  jutsuRank: string;
  quip: string;
  color: string;
}

const HOBBIES: HobbyItem[] = [
  {
    id: 'photography',
    icon: '📷',
    label: 'Photography',
    jutsuRank: 'S-RANK',
    quip: 'Freezes golden hour, candid laughs & street frames at 1/4000s.',
    color: '#F59E0B',
  },
  {
    id: 'singing',
    icon: '🎤',
    label: 'Singing',
    jutsuRank: 'A-RANK',
    quip: 'Melody Genjutsu — high notes, studio hooks & late-night jams.',
    color: '#F43F5E',
  },
  {
    id: 'instruments',
    icon: '🎸',
    label: 'Instruments',
    jutsuRank: 'A-RANK',
    quip: 'Strings, keys & rhythm loops to score every side-quest.',
    color: '#0EA5E9',
  },
  {
    id: 'sports',
    icon: '⚽',
    label: 'Sports',
    jutsuRank: 'S-RANK',
    quip: 'Full stamina bar on turf, court & pitch — never skips match day.',
    color: '#16A34A',
  },
  {
    id: 'anime',
    icon: '🍥',
    label: 'Anime & Film',
    jutsuRank: 'B-RANK',
    quip: 'Raised on Hidden Leaf arcs, ramen runs & visual storytelling.',
    color: '#EA580C',
  },
  {
    id: 'coding',
    icon: '💻',
    label: 'Creative Code',
    jutsuRank: 'S-RANK',
    quip: 'Building WebGL spirals, 3D galleries & midnight magic.',
    color: '#7C3AED',
  },
  {
    id: 'travel',
    icon: '🏔️',
    label: 'Roadtrips & Chai',
    jutsuRank: 'A-RANK',
    quip: 'Camera in backpack, playlist queued, chai in hand.',
    color: '#D97706',
  },
];

const UNUSUAL_SKILLS = [
  {
    name: 'Kagebunshino Jutsu',
    badge: 'FORBIDDEN',
    desc: 'Spawns 3 shadow clones to shoot photos, jam on instruments & ship UI before dawn.',
  },
  {
    name: 'Chakra Shutter Release',
    badge: 'PASSIVE',
    desc: 'Captures perfect team candids even when everyone else blinks.',
  },
  {
    name: 'Infinite Chai Sage Mode',
    badge: 'BUFF',
    desc: '+200% focus after midnight; immune to CSS z-index bugs.',
  },
];

const KUNAI_CURSOR_SVG = encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">
  <rect x="1" y="1" width="4" height="4" fill="#1C1917"/>
  <rect x="2" y="2" width="3" height="3" fill="#F8FAFC"/>
  <rect x="4" y="4" width="5" height="5" fill="#1C1917"/>
  <rect x="4" y="4" width="4" height="4" fill="#CBD5E1"/>
  <rect x="6" y="4" width="2" height="2" fill="#FFFFFF"/>
  <rect x="6" y="6" width="6" height="6" fill="#1C1917"/>
  <rect x="6" y="6" width="5" height="5" fill="#94A3B8"/>
  <rect x="8" y="6" width="3" height="2" fill="#F8FAFC"/>
  <rect x="9" y="9" width="6" height="6" fill="#1C1917"/>
  <rect x="9" y="9" width="5" height="5" fill="#64748B"/>
  <rect x="13" y="13" width="3" height="3" fill="#1C1917"/>
  <rect x="15" y="15" width="3" height="3" fill="#EA580C"/>
  <rect x="17" y="17" width="4" height="4" fill="#DC2626"/>
  <rect x="18" y="18" width="2" height="2" fill="#FDE68A"/>
  <rect x="20" y="20" width="3" height="3" fill="#7F1D1D"/>
  <rect x="23" y="22" width="6" height="2" fill="#1C1917"/>
  <rect x="22" y="23" width="2" height="6" fill="#1C1917"/>
  <rect x="27" y="23" width="2" height="5" fill="#1C1917"/>
  <rect x="23" y="27" width="5" height="2" fill="#1C1917"/>
</svg>
`);

const KUNAI_ACTIVE_CURSOR_SVG = encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">
  <rect x="1" y="1" width="4" height="4" fill="#EA580C"/>
  <rect x="2" y="2" width="3" height="3" fill="#FFFFFF"/>
  <rect x="4" y="4" width="5" height="5" fill="#0284C7"/>
  <rect x="4" y="4" width="4" height="4" fill="#E0F2FE"/>
  <rect x="6" y="6" width="5" height="5" fill="#38BDF8"/>
  <rect x="9" y="9" width="5" height="5" fill="#0284C7"/>
  <rect x="13" y="13" width="3" height="3" fill="#1C1917"/>
  <rect x="15" y="15" width="3" height="3" fill="#F97316"/>
  <rect x="17" y="17" width="4" height="4" fill="#DC2626"/>
  <rect x="20" y="20" width="3" height="3" fill="#7F1D1D"/>
  <rect x="23" y="22" width="5" height="2" fill="#D97706"/>
  <rect x="22" y="23" width="2" height="5" fill="#D97706"/>
  <rect x="27" y="23" width="2" height="4" fill="#D97706"/>
  <rect x="23" y="27" width="4" height="2" fill="#D97706"/>
</svg>
`);

const KUNAI_CURSOR = `url("data:image/svg+xml,${KUNAI_CURSOR_SVG}") 2 2, auto`;
const KUNAI_POINTER = `url("data:image/svg+xml,${KUNAI_ACTIVE_CURSOR_SVG}") 2 2, pointer`;

interface ClickSpark {
  id: number;
  x: number;
  y: number;
}

const PIXEL_LEAVES = [
  { left: '6%', delay: 0, dur: 11, size: 12 },
  { left: '19%', delay: 2.3, dur: 13, size: 10 },
  { left: '38%', delay: 4.5, dur: 12, size: 14 },
  { left: '62%', delay: 1.4, dur: 11.5, size: 11 },
  { left: '79%', delay: 3.8, dur: 13.5, size: 13 },
  { left: '92%', delay: 0.9, dur: 12.2, size: 10 },
];

export const NarutoCreditsStage: React.FC<NarutoCreditsStageProps> = ({
  data,
  direction,
  onPrev,
  onRestart,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [selectedHobby, setSelectedHobby] = useState<HobbyItem>(HOBBIES[0]);
  const [cloneActive, setCloneActive] = useState(false);
  const [cloneCount, setCloneCount] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [sparks, setSparks] = useState<ClickSpark[]>([]);
  const cloneTimerRef = useRef<number | null>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawHover = useMotionValue(0);
  const rawGlareX = useMotionValue(50);
  const rawGlareY = useMotionValue(35);

  const springCfg = { stiffness: 195, damping: 24, mass: 0.65 };
  const popSpringCfg = { stiffness: 185, damping: 22, mass: 0.7 };

  const rotateX = useSpring(useTransform(rawY, [-0.5, 0.5], [9, -9]), springCfg);
  const rotateY = useSpring(useTransform(rawX, [-0.5, 0.5], [-11, 11]), springCfg);
  const hoverP = useSpring(rawHover, popSpringCfg);
  const glareX = useSpring(rawGlareX, springCfg);
  const glareY = useSpring(rawGlareY, springCfg);

  // Staggered Z-depths for seamless 3D hover pop-out
  const zHeader = useTransform(hoverP, [0, 1], [0, 22]);
  const zPhoto = useTransform(hoverP, [0, 1], [0, 52]);
  const zBadge = useTransform(hoverP, [0, 1], [0, 72]);
  const zHobbies = useTransform(hoverP, [0, 1], [0, 36]);
  const zSkills = useTransform(hoverP, [0, 1], [0, 46]);
  const zStats = useTransform(hoverP, [0, 1], [0, 32]);
  const cardLiftScale = useTransform(hoverP, [0, 1], [1, 1.02]);
  const photoPopScale = useTransform(hoverP, [0, 1], [1, 1.035]);
  const shadowOpacity = useTransform(hoverP, [0, 1], [0.22, 0.48]);

  const cardTransform = useMotionTemplate`rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${cardLiftScale})`;
  const headerTransform = useMotionTemplate`translateZ(${zHeader}px)`;
  const photoTransform = useMotionTemplate`translateZ(${zPhoto}px) scale(${photoPopScale})`;
  const badgeTransform = useMotionTemplate`translateZ(${zBadge}px)`;
  const hobbiesTransform = useMotionTemplate`translateZ(${zHobbies}px)`;
  const skillsTransform = useMotionTemplate`translateZ(${zSkills}px)`;
  const statsTransform = useMotionTemplate`translateZ(${zStats}px)`;
  const glareBg = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.55) 0%, rgba(251, 146, 60, 0.14) 30%, transparent 66%)`;

  useEffect(() => {
    return () => {
      if (cloneTimerRef.current) window.clearTimeout(cloneTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setShutterFlash(true);
      window.setTimeout(() => setShutterFlash(false), 240);
    }, 4400);
    return () => window.clearInterval(id);
  }, []);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(nx);
    rawY.set(ny);
    rawGlareX.set((nx + 0.5) * 100);
    rawGlareY.set((ny + 0.5) * 100);
  };

  const handleCardEnter = () => {
    setIsHovered(true);
    rawHover.set(1);
  };

  const handleCardLeave = () => {
    setIsHovered(false);
    rawHover.set(0);
    rawX.set(0);
    rawY.set(0);
    rawGlareX.set(50);
    rawGlareY.set(35);
  };

  const triggerShadowClone = useCallback(() => {
    setCloneActive(true);
    setCloneCount((c) => c + 1);
    if (cloneTimerRef.current) window.clearTimeout(cloneTimerRef.current);
    cloneTimerRef.current = window.setTimeout(() => {
      setCloneActive(false);
    }, 2400);
  }, []);

  const spawnClickSpark = (e: React.MouseEvent<HTMLDivElement>) => {
    const id = Date.now() + Math.random();
    setSparks((prev) => [...prev.slice(-5), { id, x: e.clientX, y: e.clientY }]);
    window.setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id));
    }, 480);
  };

  return (
    <motion.div
      initial={{ x: direction >= 0 ? '100vw' : '-100vw', opacity: 0.4 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: direction >= 0 ? '-100vw' : '100vw', opacity: 0.4 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      onClick={spawnClickSpark}
      style={{ cursor: KUNAI_CURSOR }}
      className="naruto-credits-scope fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#FFEBD2] text-stone-900 select-none"
    >
      <style>{`
        .naruto-credits-scope button,
        .naruto-credits-scope [data-kunai-btn="true"] {
          cursor: ${KUNAI_POINTER} !important;
        }
        @keyframes pixelScan {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(250%); }
        }
        @keyframes photoBreath {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.028); }
        }
      `}</style>

      {/* Light Orange Warm Scroll Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 88% 75% at 50% 24%, #FFF8EE 0%, #FFE8CA 52%, #FFD4A3 100%)',
        }}
      />

      {/* Light Halftone Dot + Soft Paper Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(rgba(194, 65, 12, 0.14) 1px, transparent 1px), linear-gradient(rgba(180, 83, 9, 0.045) 1px, transparent 1px)',
          backgroundSize: '14px 14px, 4px 4px',
        }}
      />
      <div className="film-grain pointer-events-none absolute inset-0 opacity-75" />

      {/* Drifting Non-Rotating Konoha Pixel Leaves */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {PIXEL_LEAVES.map((leaf, i) => (
          <motion.div
            key={i}
            initial={{ y: '-6vh', x: 0, opacity: 0 }}
            animate={{
              y: '106vh',
              x: [0, 22, -14, 18],
              opacity: [0, 0.65, 0.65, 0],
            }}
            transition={{
              duration: leaf.dur,
              delay: leaf.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
            style={{ left: leaf.left }}
            className="absolute top-0"
          >
            <svg
              width={leaf.size}
              height={leaf.size}
              viewBox="0 0 8 8"
              shapeRendering="crispEdges"
            >
              <rect x="3" y="0" width="2" height="2" fill="#EA580C" />
              <rect x="1" y="2" width="6" height="3" fill="#F97316" />
              <rect x="2" y="5" width="4" height="2" fill="#FB923C" />
              <rect x="3" y="7" width="1" height="1" fill="#F59E0B" />
            </svg>
          </motion.div>
        ))}
      </div>

      {/* Subtle Warm Pixel Konoha Horizon Silhouette */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 44"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-22"
      >
        <rect x="0" y="32" width="320" height="12" fill="#C2410C" />
        <rect x="10" y="20" width="24" height="12" fill="#EA580C" />
        <rect x="16" y="16" width="12" height="4" fill="#F97316" />
        <rect x="48" y="24" width="20" height="8" fill="#EA580C" />
        <rect x="82" y="14" width="34" height="18" fill="#C2410C" />
        <rect x="94" y="8" width="10" height="6" fill="#EA580C" />
        <rect x="132" y="22" width="28" height="10" fill="#EA580C" />
        <rect x="180" y="18" width="32" height="14" fill="#C2410C" />
        <rect x="228" y="24" width="22" height="8" fill="#EA580C" />
        <rect x="262" y="12" width="36" height="20" fill="#C2410C" />
        <rect x="274" y="6" width="12" height="6" fill="#EA580C" />
      </svg>

      {/* Click Kunai Spark Bursts */}
      <AnimatePresence>
        {sparks.map((s) => (
          <motion.div
            key={s.id}
            initial={{ scale: 0.4, opacity: 1 }}
            animate={{ scale: 1.8, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            style={{ left: s.x - 16, top: s.y - 16 }}
            className="pointer-events-none fixed z-50 h-8 w-8"
          >
            <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="h-full w-full">
              <rect x="7" y="0" width="2" height="4" fill="#EA580C" />
              <rect x="7" y="12" width="2" height="4" fill="#EA580C" />
              <rect x="0" y="7" width="4" height="2" fill="#0284C7" />
              <rect x="12" y="7" width="4" height="2" fill="#0284C7" />
              <rect x="3" y="3" width="2" height="2" fill="#F59E0B" />
              <rect x="11" y="11" width="2" height="2" fill="#F59E0B" />
            </svg>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Single-Page Centered Layout (fits 100vh with no scroll on desktop) */}
      <div className="relative z-20 flex-1 overflow-y-auto md:overflow-hidden px-4 pt-3.5 pb-[82px] sm:px-8 sm:pt-4">
        <div className="mx-auto flex h-full max-w-[1160px] flex-col items-center justify-between gap-2.5">
          {/* Compact Header with Naruto Logo */}
          <div className="flex flex-col items-center text-center">
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <img
                src={narutoLogo}
                alt="Naruto"
                draggable={false}
                className="h-11 sm:h-14 w-auto drop-shadow-[0_4px_10px_rgba(194,65,12,0.28)]"
              />
              <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 rounded-sm border border-orange-600/70 bg-white/85 px-2.5 py-0.5 shadow-[2px_2px_0px_#C2410C]">
                  <span className="font-pixel-badge text-[9px] font-bold tracking-[0.14em] text-orange-800">
                    HIDDEN LEAF CREDITS • {data.totalQuestions} AWARDS EDITION
                  </span>
                </div>
                <h1 className="mt-1 font-pixel-title text-2xl sm:text-3xl font-bold uppercase leading-none tracking-tight text-stone-950 drop-shadow-[2px_2px_0px_rgba(234,88,12,0.25)]">
                  SHINOBI CREATOR CARD
                </h1>
              </div>
            </div>
            <p className="mt-1 font-pixel-body text-xs sm:text-[13px] font-medium text-orange-900/80">
              Hover card for 3D pop-out • Click photo for Kage Bunshin • Tap hobbies to inspect
            </p>
          </div>

          {/* Wide 3-Column Horizontal 3D Interactive Card */}
          <div
            className="relative w-full max-w-[1120px]"
            style={{ perspective: 1400 }}
          >
            <motion.div
              style={{ opacity: shadowOpacity }}
              className="pointer-events-none absolute -bottom-4 inset-x-10 h-10 rounded-full bg-orange-900/30 blur-2xl"
            />

            <motion.div
              ref={cardRef}
              onPointerMove={handleCardPointerMove}
              onPointerEnter={handleCardEnter}
              onPointerLeave={handleCardLeave}
              style={{
                transform: cardTransform,
                transformStyle: 'preserve-3d',
              }}
              className="relative w-full"
            >
              {/* Layer 0: Warm Scroll Card Base */}
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl border-[3px] border-orange-600 bg-gradient-to-br from-[#FFFDF9] via-[#FFF6E9] to-[#FFECD4] shadow-[9px_9px_0px_#C2410C,0_22px_55px_rgba(124,45,18,0.2)]"
                style={{ transform: 'translateZ(0px)' }}
              >
                <div className="relative h-full w-full overflow-hidden rounded-[13px]">
                  <motion.div
                    style={{ background: glareBg }}
                    className="absolute inset-0 transition-opacity duration-300"
                  />
                  <svg
                    viewBox="0 0 120 120"
                    className="absolute -right-8 -bottom-10 h-48 w-48 opacity-[0.06] text-orange-700"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                  >
                    <path d="M60 60m-6 0a6 6 0 1 0 12 0a12 12 0 1 0 -24 0a18 18 0 1 0 36 0a24 24 0 1 0 -48 0a30 30 0 1 0 60 0" />
                  </svg>
                </div>
              </div>

              {/* Layered 3D Interior */}
              <div
                className="relative p-4 sm:p-5"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* Layer 1: Top Ninja Registration Header */}
                <motion.div
                  style={{ transform: headerTransform, transformStyle: 'preserve-3d' }}
                  className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-orange-500/25 pb-3"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-2 rounded-md border-2 border-stone-800 bg-stone-900 px-2.5 py-1 shadow-[2px_2px_0px_#EA580C]">
                      <svg width="16" height="11" viewBox="0 0 16 12" shapeRendering="crispEdges">
                        <rect x="6" y="2" width="4" height="2" fill="#F8FAFC" />
                        <rect x="4" y="4" width="2" height="4" fill="#F8FAFC" />
                        <rect x="6" y="8" width="5" height="2" fill="#F8FAFC" />
                        <rect x="10" y="5" width="2" height="3" fill="#F8FAFC" />
                        <rect x="12" y="8" width="2" height="2" fill="#FB923C" />
                      </svg>
                      <span className="font-pixel-badge text-[10px] font-bold tracking-wider text-white">
                        KONOHA • ID #001
                      </span>
                    </div>

                    <h2 className="font-pixel-title text-xl sm:text-2xl font-bold uppercase tracking-tight text-stone-950">
                      ASHISH CHAUDHARY
                    </h2>

                    <span className="rounded-sm border border-orange-500/50 bg-orange-500/15 px-2 py-0.5 font-pixel-title text-[11px] font-bold uppercase tracking-wider text-orange-800">
                      S-Rank Creator
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-pixel-title text-xs font-bold text-stone-800">
                    <span className="text-orange-700">CHAKRA</span>
                    <div className="flex h-3 w-24 sm:w-28 rounded-xs border-2 border-stone-800 bg-stone-900/10 p-0.5">
                      <motion.div
                        animate={{ width: isHovered ? '100%' : '84%' }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        className="h-full bg-gradient-to-r from-orange-500 via-amber-500 to-sky-500"
                      />
                    </div>
                    <span className="text-sky-700">9999</span>
                  </div>
                </motion.div>

                {/* 3-Column Horizontal Body: Left Full Photo | Center Hobbies & Skills | Right 3 Stat Cards */}
                <div
                  className="mt-3.5 grid grid-cols-1 items-stretch gap-4 md:grid-cols-12"
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  {/* LEFT (col-span-3): Full 9:16 Portrait Photo + Kage Bunshin Button */}
                  <div
                    className="md:col-span-3 flex flex-col items-center justify-between"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    <motion.div
                      data-kunai-btn="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerShadowClone();
                      }}
                      style={{ transform: photoTransform, transformStyle: 'preserve-3d' }}
                      className="group relative flex flex-col items-center cursor-pointer"
                    >
                      <motion.div
                        animate={{
                          scale: isHovered || cloneActive ? 1.035 : 1,
                          opacity: isHovered || cloneActive ? 0.9 : 0.45,
                        }}
                        transition={{ duration: 0.35 }}
                        className="pointer-events-none absolute -inset-2 rounded-xl border-2 border-dashed border-orange-500/60 bg-orange-400/10"
                      />

                      <AnimatePresence>
                        {cloneActive && (
                          <>
                            <motion.div
                              initial={{ x: 0, opacity: 0, scale: 0.85 }}
                              animate={{ x: -30, opacity: 0.78, scale: 0.94 }}
                              exit={{ x: 0, opacity: 0, scale: 0.75 }}
                              transition={{ type: 'spring', stiffness: 250, damping: 19 }}
                              style={{ transform: 'translateZ(18px)' }}
                              className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl border-2 border-sky-400 bg-sky-900/40 shadow-[0_12px_28px_rgba(14,165,233,0.45)]"
                            >
                              <img
                                src={creditsPortrait}
                                alt="Shadow clone left"
                                className="h-full w-full object-contain bg-stone-950 opacity-75 saturate-150 hue-rotate-15"
                              />
                            </motion.div>
                            <motion.div
                              initial={{ x: 0, opacity: 0, scale: 0.85 }}
                              animate={{ x: 30, opacity: 0.78, scale: 0.94 }}
                              exit={{ x: 0, opacity: 0, scale: 0.75 }}
                              transition={{ type: 'spring', stiffness: 250, damping: 19 }}
                              style={{ transform: 'translateZ(18px)' }}
                              className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl border-2 border-orange-500 bg-orange-900/40 shadow-[0_12px_28px_rgba(234,88,12,0.45)]"
                            >
                              <img
                                src={creditsPortrait}
                                alt="Shadow clone right"
                                className="h-full w-full object-contain bg-stone-950 opacity-75 contrast-125"
                              />
                            </motion.div>
                            <motion.div
                              initial={{ scale: 0.6, y: 8, opacity: 0 }}
                              animate={{ scale: 1.05, y: -12, opacity: 1 }}
                              exit={{ opacity: 0, y: -20 }}
                              className="pointer-events-none absolute -top-4 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-sm border-2 border-stone-900 bg-sky-500 px-2.5 py-0.5 font-pixel-badge text-[9px] font-bold text-white shadow-[3px_3px_0px_#0C4A6E]"
                            >
                              POOF! KAGE BUNSHIN ×3!
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>

                      {/* Exact 9:16 frame showing the full photo without cropping */}
                      <div className="relative aspect-[9/16] h-[300px] sm:h-[330px] overflow-hidden rounded-xl border-[3px] border-stone-900 bg-stone-950 shadow-[5px_5px_0px_#EA580C]">
                        <img
                          src={creditsPortrait}
                          alt="Ashish Chaudhary"
                          draggable={false}
                          style={{ animation: 'photoBreath 8s ease-in-out infinite' }}
                          className="h-full w-full object-contain"
                        />

                        <div
                          aria-hidden="true"
                          style={{ animation: 'pixelScan 4.8s linear infinite' }}
                          className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-transparent via-amber-200/30 to-transparent"
                        />

                        <motion.div
                          animate={{ opacity: shutterFlash ? 0.5 : 0 }}
                          transition={{ duration: 0.16 }}
                          className="pointer-events-none absolute inset-0 bg-white"
                        />

                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pt-6 pb-2 text-left">
                          <p className="font-pixel-title text-sm font-bold tracking-wide text-amber-300">
                            LEAF SHINOBI
                          </p>
                          <p className="font-pixel-body text-[11px] text-stone-200">
                            Dev • Photo • Music
                          </p>
                        </div>
                      </div>

                      <motion.div
                        style={{ transform: badgeTransform }}
                        className="pointer-events-none absolute -top-2.5 -right-2.5 rounded-sm border-2 border-stone-900 bg-orange-500 px-2.5 py-0.5 font-pixel-badge text-[10px] font-bold text-white shadow-[3px_3px_0px_#7C2D12]"
                      >
                        📷 LVL 99
                      </motion.div>
                    </motion.div>

                    <motion.button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerShadowClone();
                      }}
                      style={{ transform: hobbiesTransform }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-md border-2 border-stone-900 bg-sky-500 px-3.5 py-1.5 font-pixel-title text-xs font-bold uppercase tracking-wider text-white shadow-[3px_3px_0px_#0C4A6E] transition hover:bg-sky-400 active:translate-y-0.5"
                    >
                      <span>⚡ Kage Bunshin</span>
                      {cloneCount > 0 && (
                        <span className="rounded-xs bg-stone-950/30 px-1.5 py-0.5 text-[10px] text-amber-200">
                          ×{cloneCount}
                        </span>
                      )}
                    </motion.button>
                  </div>

                  {/* CENTER (col-span-7): Hobbies + Unusual Skills */}
                  <div
                    className="md:col-span-7 flex flex-col justify-between gap-3.5"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    {/* Layer 3: Hobbies Section */}
                    <motion.div
                      style={{ transform: hobbiesTransform, transformStyle: 'preserve-3d' }}
                      className="rounded-xl border-2 border-orange-500/35 bg-white/85 p-3.5 sm:p-4 shadow-[4px_4px_0px_rgba(194,65,12,0.18)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-pixel-title text-xs sm:text-sm font-bold uppercase tracking-wider text-orange-800">
                          Hobbies & Side-Quests
                        </span>
                        <span className="font-pixel-badge text-[9px] font-bold text-stone-500">
                          TAP ANY BADGE
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {HOBBIES.map((h) => {
                          const active = selectedHobby.id === h.id;
                          return (
                            <button
                              key={h.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedHobby(h);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1 font-pixel-body text-xs sm:text-[13px] font-semibold transition ${
                                active
                                  ? 'border-stone-900 bg-orange-500 text-white shadow-[2px_2px_0px_#7C2D12]'
                                  : 'border-orange-300/80 bg-orange-50/90 text-stone-800 hover:border-orange-500 hover:bg-orange-100'
                              }`}
                            >
                              <span>{h.icon}</span>
                              <span>{h.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-2.5 flex items-center gap-2 border-t border-orange-200 pt-2.5">
                        <span
                          className="shrink-0 rounded-xs px-2 py-0.5 font-pixel-badge text-[9px] font-bold text-white"
                          style={{ backgroundColor: selectedHobby.color }}
                        >
                          {selectedHobby.jutsuRank}
                        </span>
                        <p className="font-pixel-body text-xs sm:text-[13px] font-medium text-stone-800">
                          {selectedHobby.quip}
                        </p>
                      </div>
                    </motion.div>

                    {/* Layer 4: Unusual Skills & Jutsu */}
                    <motion.div
                      style={{ transform: skillsTransform, transformStyle: 'preserve-3d' }}
                      className="flex-1 flex flex-col justify-between rounded-xl border-2 border-orange-600/60 bg-gradient-to-br from-[#FFF3E0] to-[#FFE4C4] p-3.5 sm:p-4 shadow-[4px_4px_0px_#C2410C]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-title text-xs sm:text-sm font-bold uppercase tracking-wider text-stone-950">
                          Unusual Skills & Jutsu
                        </span>
                        <span className="rounded-xs bg-orange-600 px-2 py-0.5 font-pixel-badge text-[9px] font-bold text-white">
                          SCROLL EQUIPPED
                        </span>
                      </div>

                      <div className="mt-2.5 grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                        {UNUSUAL_SKILLS.map((skill) => (
                          <div
                            key={skill.name}
                            className="flex flex-col justify-between rounded-lg border border-orange-400/50 bg-white/85 p-2.5 shadow-xs"
                          >
                            <div>
                              <span className="inline-block rounded-xs bg-rose-600 px-1.5 py-0.5 font-pixel-badge text-[8px] font-bold text-white">
                                {skill.badge}
                              </span>
                              <p className="mt-1 font-pixel-title text-[13px] font-bold leading-snug text-stone-950">
                                ✦ {skill.name}
                              </p>
                            </div>
                            <p className="mt-1.5 font-pixel-body text-[11px] sm:text-xs leading-snug text-stone-700">
                              {skill.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </div>

                  {/* RIGHT (col-span-2): Three Vertical Stat Cards (Creativity, Chai & Sports, Clones) */}
                  <motion.div
                    style={{ transform: statsTransform, transformStyle: 'preserve-3d' }}
                    className="md:col-span-2 grid grid-cols-3 md:grid-cols-1 gap-2.5"
                  >
                    {[
                      { label: 'CREATIVITY', val: '100%', sub: 'MAXED', bar: 'bg-amber-500' },
                      { label: 'CHAI & SPORTS', val: '99+', sub: 'STAMINA', bar: 'bg-orange-600' },
                      {
                        label: 'CLONES',
                        val: cloneActive ? '3×' : 'READY',
                        sub: cloneActive ? 'ACTIVE' : 'JUTSU',
                        bar: 'bg-sky-500',
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="flex flex-col justify-between rounded-xl border-2 border-stone-800/85 bg-white/90 px-3 py-3 text-center shadow-[4px_4px_0px_rgba(194,65,12,0.32)]"
                      >
                        <p className="font-pixel-badge text-[9px] font-bold tracking-wider text-stone-500">
                          {stat.label}
                        </p>
                        <div className="my-1">
                          <p className="font-pixel-title text-xl sm:text-2xl font-bold leading-none text-stone-950">
                            {stat.val}
                          </p>
                          <p className="mt-1 font-pixel-badge text-[8px] font-bold text-orange-700">
                            {stat.sub}
                          </p>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-orange-100">
                          <div className={`h-full w-full ${stat.bar}`} />
                        </div>
                      </div>
                    ))}
                  </motion.div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Bottom Action Buttons (sit cleanly above BottomDock) */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onPrev}
              className="inline-flex items-center gap-2 rounded-md border-2 border-stone-800 bg-white/90 px-4 py-2 font-pixel-title text-xs font-bold uppercase tracking-wider text-stone-900 shadow-[3px_3px_0px_#78716C] transition hover:border-orange-600 hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Hall of Fame</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-2 rounded-md border-2 border-stone-900 bg-orange-500 px-5 py-2 font-pixel-title text-xs font-bold uppercase tracking-wider text-white shadow-[3px_3px_0px_#7C2D12] transition hover:bg-orange-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay Journey</span>
              <Sparkles className="h-3.5 w-3.5 text-amber-200" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
