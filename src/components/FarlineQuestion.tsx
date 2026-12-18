import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Question, Stage } from '../types/awards';
import { STATIC_ASSETS } from '../utils/mediaLoader';
import {
  BOARD_D,
  BOARD_H,
  BOARD_W,
  BOARD_YAW,
  clamp,
  CLIP_ANCHOR_X,
  createBoardTexture,
  DEFAULT_WIRE_SAG,
  FOCUS_T,
  getFarlineCameraPose,
  getWirePoint,
  padTwo,
  wireTFromRel,
} from '../utils/farlineGeometry';

interface FarlineQuestionProps {
  questions: Question[];
  currentIndex: number;
  direction: number;
  fromHome: boolean;
  isDetaching: boolean;
  onRevealNominees: () => void;
  onPrev: () => void;
  onJumpToQuestion: (index: number) => void;
  onGoHome: () => void;
}

type MotionMode = 'smooth' | 'restrained' | 'off';

interface CameraSettingsState {
  pan: number;
  elevation: number;
  fov: number;
  scale: number;
  motion: MotionMode;
}

const DEFAULT_CAMERA: CameraSettingsState = {
  pan: 0,
  elevation: 0,
  fov: 32,
  scale: 1,
  motion: 'smooth',
};

export const FarlineQuestion: React.FC<FarlineQuestionProps> = ({
  questions,
  currentIndex,
  direction,
  fromHome,
  isDetaching,
  onRevealNominees,
  onPrev,
  onJumpToQuestion,
  onGoHome,
}) => {
  const rawId = useId();
  const scopeId = useMemo(
    () => `fl3d-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
    [rawId]
  );

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState({ width: 1280, height: 800 });

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setBounds({ width: r.width, height: r.height });
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const isPhone = bounds.width < 640;

  // Respect OS reduced-motion preference
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const [cameraCfg, setCameraCfg] =
    useState<CameraSettingsState>(DEFAULT_CAMERA);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);

  const effectiveMotion: MotionMode = prefersReducedMotion
    ? 'off'
    : cameraCfg.motion;

  const maxIndex = Math.max(0, questions.length - 1);

  // Refs synced into the 60fps Three.js loop
  const cameraCfgRef = useRef(cameraCfg);
  cameraCfgRef.current = cameraCfg;
  const effectiveMotionRef = useRef(effectiveMotion);
  effectiveMotionRef.current = effectiveMotion;
  const isDetachingRef = useRef(isDetaching);
  isDetachingRef.current = isDetaching;
  const activeIndexRef = useRef(currentIndex);
  activeIndexRef.current = currentIndex;

  const onRevealRef = useRef(onRevealNominees);
  onRevealRef.current = onRevealNominees;
  const onJumpRef = useRef(onJumpToQuestion);
  onJumpRef.current = onJumpToQuestion;

  // Continuous scroll offset (active board sits at FOCUS_T in lower-left foreground)
  const minOffset = -FOCUS_T;
  const maxOffset = Math.max(minOffset, maxIndex - FOCUS_T);
  const targetOffsetRef = useRef(clamp(currentIndex - FOCUS_T, minOffset, maxOffset));
  const currentOffsetRef = useRef(targetOffsetRef.current);
  const velocityRef = useRef(0);
  const lastSyncedIdxRef = useRef(currentIndex);
  const hoveredBoardIdxRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const lastPointerXRef = useRef(0);
  const lastPointerTimeRef = useRef(0);
  const snapTimerRef = useRef<number | null>(null);

  // Sync external question index changes (Prev/Next, Grid Drawer, BottomDock)
  useEffect(() => {
    if (lastSyncedIdxRef.current !== currentIndex) {
      lastSyncedIdxRef.current = currentIndex;
      targetOffsetRef.current = clamp(currentIndex - FOCUS_T, minOffset, maxOffset);
      velocityRef.current = 0;
      if (effectiveMotionRef.current === 'off') {
        currentOffsetRef.current = targetOffsetRef.current;
      }
    }
  }, [currentIndex, minOffset, maxOffset]);

  const scheduleSnap = useCallback(
    (delayMs = 150) => {
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(() => {
        if (isDraggingRef.current) return;
        const nearestIdx = clamp(
          Math.round(targetOffsetRef.current + FOCUS_T),
          0,
          maxIndex
        );
        targetOffsetRef.current = clamp(nearestIdx - FOCUS_T, minOffset, maxOffset);
        velocityRef.current = 0;
        if (nearestIdx !== lastSyncedIdxRef.current) {
          lastSyncedIdxRef.current = nearestIdx;
          onJumpRef.current(nearestIdx);
        }
      }, delayMs);
    },
    [maxIndex, minOffset, maxOffset]
  );

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    };
  }, []);

  // Escape closes Camera Settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen]);

  // -------------------------------------------------------------------------
  // Three.js Scene Setup & Animation Loop
  // -------------------------------------------------------------------------
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      cameraCfgRef.current.fov,
      width / height,
      0.1,
      120
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    // Gallery lighting: clean top-left soft key + warm ambient fill
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xeae5da, 1.45);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffdf8, 1.35);
    dirLight.position.set(-7, 11, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 36;
    dirLight.shadow.camera.left = -10;
    dirLight.shadow.camera.right = 14;
    dirLight.shadow.camera.top = 10;
    dirLight.shadow.camera.bottom = -10;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Subtle shadow-catching gallery floor beneath prints
    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.085 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(1, -4.35, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    // Thick cream/birch gallery board geometry anchored at top-left clip (0,0,0)
    const boardGeo = new THREE.BoxGeometry(BOARD_W, BOARD_H, BOARD_D);
    boardGeo.translate(BOARD_W * (0.5 - CLIP_ANCHOR_X), -BOARD_H * 0.5, 0);

    const edgeRightMat = new THREE.MeshStandardMaterial({
      color: 0xddd4bf,
      roughness: 0.72,
      metalness: 0.02,
    });
    const edgeLeftMat = new THREE.MeshStandardMaterial({
      color: 0xd0c6b0,
      roughness: 0.75,
      metalness: 0.02,
    });
    const edgeTopMat = new THREE.MeshStandardMaterial({
      color: 0xe8e0cd,
      roughness: 0.65,
      metalness: 0.02,
    });
    const edgeBottomMat = new THREE.MeshStandardMaterial({
      color: 0xc8bea8,
      roughness: 0.8,
      metalness: 0.02,
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: 0xebe6da,
      roughness: 0.85,
    });

    // Shared 3D clothespin geometry (dual wooden/brass-toned prongs + spring band)
    const prongGeo = new THREE.BoxGeometry(0.11, 0.44, 0.06);
    const bandGeo = new THREE.BoxGeometry(0.125, 0.065, 0.16);
    const clipFrontMat = new THREE.MeshStandardMaterial({
      color: 0xd1c4a6,
      roughness: 0.52,
      metalness: 0.15,
    });
    const clipBackMat = new THREE.MeshStandardMaterial({
      color: 0xbcae8d,
      roughness: 0.58,
      metalness: 0.15,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x786e5a,
      roughness: 0.35,
      metalness: 0.65,
    });

    const festiveUrl = STATIC_ASSETS.find((a) =>
      a.filename.toLowerCase().includes('istock')
    )?.url;

    const textures: THREE.CanvasTexture[] = [];
    const frontMaterials: THREE.MeshBasicMaterial[] = [];

    interface BoardNode {
      idx: number;
      group: THREE.Group;
      mesh: THREE.Mesh;
      clipGroup: THREE.Group;
      tex: THREE.CanvasTexture;
      detachProgress: number;
    }

    const boards: BoardNode[] = questions.map((q, idx) => {
      const group = new THREE.Group();
      const tex = createBoardTexture(q, null);
      textures.push(tex);
      const frontMat = new THREE.MeshBasicMaterial({ map: tex });
      frontMaterials.push(frontMat);

      const mesh = new THREE.Mesh(boardGeo, [
        edgeRightMat,
        edgeLeftMat,
        edgeTopMat,
        edgeBottomMat,
        frontMat,
        backMat,
      ]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { questionIndex: idx };
      group.add(mesh);

      // Dual-prong wooden/brass clothespin straddling top edge right on the wire
      const clipGroup = new THREE.Group();
      const frontProng = new THREE.Mesh(prongGeo, clipFrontMat);
      frontProng.position.set(0, 0.08, 0.062);
      const backProng = new THREE.Mesh(prongGeo, clipBackMat);
      backProng.position.set(0, 0.08, -0.062);
      const springBand = new THREE.Mesh(bandGeo, bandMat);
      springBand.position.set(0, 0.12, 0);
      clipGroup.add(frontProng, backProng, springBand);
      clipGroup.position.set(0, 0, 0);
      group.add(clipGroup);

      scene.add(group);
      return {
        idx,
        group,
        mesh,
        clipGroup,
        tex,
        detachProgress: 0,
      };
    });

    // Load festive background texture asynchronously if present
    let cancelled = false;
    if (festiveUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        boards.forEach((b, idx) => {
          const q = questions[idx];
          if (q.index % 5 === 0) {
            const newTex = createBoardTexture(q, img);
            b.tex.dispose();
            b.tex = newTex;
            frontMaterials[idx].map = newTex;
            frontMaterials[idx].needsUpdate = true;
            textures[idx] = newTex;
          }
        });
      };
      img.src = festiveUrl;
    }

    // 3D sagging wire mesh (TubeGeometry rebuilt cleanly on sag changes)
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x3b3a36 });
    let currentWireSag = -1;
    let wireMesh: THREE.Mesh | null = null;

    const rebuildWire = (sagAmp: number) => {
      if (Math.abs(sagAmp - currentWireSag) < 0.002 && wireMesh) return;
      currentWireSag = sagAmp;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 60; i++) {
        const t = -3.2 + (i / 60) * 17.7;
        pts.push(getWirePoint(t, sagAmp));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const nextGeo = new THREE.TubeGeometry(curve, 72, 0.014, 6, false);
      if (wireMesh) {
        wireMesh.geometry.dispose();
        wireMesh.geometry = nextGeo;
      } else {
        wireMesh = new THREE.Mesh(nextGeo, wireMat);
        scene.add(wireMesh);
      }
    };
    rebuildWire(0.66);

    // Raycaster for hover + click
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const interactableMeshes = boards.map((b) => b.mesh);

    const pickBoardAt = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactableMeshes, false);
      for (const hit of hits) {
        const idx = hit.object.userData?.questionIndex;
        if (typeof idx === 'number' && boards[idx].group.visible) {
          return idx;
        }
      }
      return null;
    };

    const onPointerMoveCanvas = (e: PointerEvent) => {
      if (isDraggingRef.current) {
        const dx = e.clientX - dragStartXRef.current;
        if (Math.abs(dx) > 5 && !dragMovedRef.current) {
          dragMovedRef.current = true;
          setIsDraggingUI(true);
        }
        if (dragMovedRef.current) {
          const w = container.clientWidth || 1280;
          const pixelsPerCard = w < 640 ? 150 : 210;
          const next = clamp(
            dragStartOffsetRef.current - dx / pixelsPerCard,
            minOffset,
            maxOffset
          );
          targetOffsetRef.current = next;
          if (effectiveMotionRef.current === 'off') {
            currentOffsetRef.current = next;
          }

          const now = performance.now();
          const dt = Math.max(0.008, (now - lastPointerTimeRef.current) / 1000);
          const stepDx = e.clientX - lastPointerXRef.current;
          velocityRef.current = clamp(-stepDx / pixelsPerCard / dt, -5.5, 5.5);
          lastPointerXRef.current = e.clientX;
          lastPointerTimeRef.current = now;
        }
        return;
      }

      const hit = pickBoardAt(e.clientX, e.clientY);
      hoveredBoardIdxRef.current = hit;
      renderer.domElement.style.cursor = hit !== null ? 'pointer' : 'grab';
    };

    const onPointerDownCanvas = (e: PointerEvent) => {
      if (isDetachingRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDraggingRef.current = true;
      dragMovedRef.current = false;
      dragStartXRef.current = e.clientX;
      dragStartOffsetRef.current = targetOffsetRef.current;
      lastPointerXRef.current = e.clientX;
      lastPointerTimeRef.current = performance.now();
      velocityRef.current = 0;
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerUpCanvas = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDraggingUI(false);

      if (!dragMovedRef.current) {
        const hit = pickBoardAt(e.clientX, e.clientY);
        if (hit !== null) {
          if (hit === activeIndexRef.current) {
            onRevealRef.current();
          } else {
            targetOffsetRef.current = clamp(hit - FOCUS_T, minOffset, maxOffset);
            velocityRef.current = 0;
            if (effectiveMotionRef.current === 'off') {
              currentOffsetRef.current = targetOffsetRef.current;
            }
            lastSyncedIdxRef.current = hit;
            onJumpRef.current(hit);
          }
        }
      } else {
        scheduleSnap(Math.abs(velocityRef.current) < 0.25 ? 40 : 320);
      }

      window.setTimeout(() => {
        dragMovedRef.current = false;
      }, 45);
      renderer.domElement.style.cursor =
        hoveredBoardIdxRef.current !== null ? 'pointer' : 'grab';
    };

    const onWheelCanvas = (e: WheelEvent) => {
      if (isDetachingRef.current) return;
      const dominant =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(dominant) < 0.5) return;
      e.preventDefault();
      const next = clamp(
        targetOffsetRef.current + dominant * 0.0022,
        minOffset,
        maxOffset
      );
      targetOffsetRef.current = next;
      velocityRef.current = 0;
      if (effectiveMotionRef.current === 'off') {
        currentOffsetRef.current = next;
      }
      scheduleSnap(180);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointermove', onPointerMoveCanvas);
    domEl.addEventListener('pointerdown', onPointerDownCanvas);
    window.addEventListener('pointerup', onPointerUpCanvas);
    domEl.addEventListener('wheel', onWheelCanvas, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 60fps render loop
    let rafId = 0;
    let lastTime = performance.now();
    let mountStartTime: number | null = null;
    let wireSagCurrent = DEFAULT_WIRE_SAG;
    const tmpPos = new THREE.Vector3();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const motionMode = effectiveMotionRef.current;
      const cfg = cameraCfgRef.current;
      const detaching = isDetachingRef.current;
      const activeIdx = activeIndexRef.current;

      // Scroll inertia & damping
      if (motionMode === 'off') {
        currentOffsetRef.current = targetOffsetRef.current;
        velocityRef.current = 0;
      } else {
        if (!isDraggingRef.current && Math.abs(velocityRef.current) > 0.001) {
          targetOffsetRef.current = clamp(
            targetOffsetRef.current + velocityRef.current * dt,
            minOffset,
            maxOffset
          );
          velocityRef.current *= Math.pow(0.035, dt);
          if (Math.abs(velocityRef.current) <= 0.06) {
            velocityRef.current = 0;
            const nearest = clamp(
              Math.round(targetOffsetRef.current + FOCUS_T),
              0,
              maxIndex
            );
            targetOffsetRef.current = clamp(nearest - FOCUS_T, minOffset, maxOffset);
          }
        }
        const stiffness = motionMode === 'smooth' ? 10.5 : 16;
        const diff = targetOffsetRef.current - currentOffsetRef.current;
        if (Math.abs(diff) > 0.0003) {
          currentOffsetRef.current += diff * Math.min(1, dt * stiffness);
        } else {
          currentOffsetRef.current = targetOffsetRef.current;
        }
      }

      // Report live rounded index while scrolling/coasting
      const liveRounded = clamp(
        Math.round(currentOffsetRef.current + FOCUS_T),
        0,
        maxIndex
      );
      if (liveRounded !== lastSyncedIdxRef.current) {
        lastSyncedIdxRef.current = liveRounded;
        onJumpRef.current(liveRounded);
      }

      // Responsive camera framing for portrait phones vs landscape desktop
      const pose = getFarlineCameraPose(
        camera.aspect,
        cfg.fov,
        cfg.pan,
        cfg.elevation
      );

      if (Math.abs(camera.fov - pose.fov) > 0.05) {
        camera.fov +=
          (pose.fov - camera.fov) * (motionMode === 'off' ? 1 : 0.16);
        camera.updateProjectionMatrix();
      }

      camera.position.set(pose.camX, pose.camY, pose.camZ);
      camera.lookAt(pose.lookX, pose.lookY, 0);

      // Wire twang when detaching
      const targetSag = detaching ? 0.36 : DEFAULT_WIRE_SAG;
      wireSagCurrent +=
        (targetSag - wireSagCurrent) * (motionMode === 'off' ? 1 : 0.18);
      rebuildWire(wireSagCurrent);

      // Position & animate visible 3D boards along the diagonal wire
      if (mountStartTime === null) mountStartTime = now;
      const swayRamp = fromHome ? clamp((now - mountStartTime) / 800, 0, 1) : 1;
      const timeSec = now * 0.0011;
      for (const b of boards) {
        const rel = b.idx - (currentOffsetRef.current + FOCUS_T);
        const t = wireTFromRel(rel);
        const visible = t >= -3.0 && t <= 13.5;
        b.group.visible = visible;
        if (!visible) continue;

        getWirePoint(t, wireSagCurrent, tmpPos);

        const isActive = b.idx === activeIdx;
        const activeDetaching = isActive && detaching;
        const targetDetach = activeDetaching ? 1 : 0;
        b.detachProgress +=
          (targetDetach - b.detachProgress) *
          (motionMode === 'off' ? 1 : Math.min(1, dt * 11));
        const dp = b.detachProgress;

        const isHovered = hoveredBoardIdxRef.current === b.idx;
        const hoverY =
          isHovered && motionMode !== 'off' && !activeDetaching ? 0.14 : 0;
        const swayZ =
          motionMode === 'smooth' && !activeDetaching
            ? Math.sin(timeSec + b.idx * 0.9) * 0.014 * swayRamp
            : 0;

        b.group.position.set(
          tmpPos.x - dp * 1.4,
          tmpPos.y + hoverY + dp * 1.15,
          tmpPos.z + dp * 2.4
        );
        b.group.scale.setScalar(cfg.scale * (1 + dp * 0.08));
        b.group.rotation.set(0, BOARD_YAW * (1 - dp * 0.82), swayZ);

        // Unclip clothespin upward when detaching
        b.clipGroup.position.set(0, dp * 1.35, 0);
        b.clipGroup.rotation.set(dp * 0.35, 0, dp * 0.45);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      domEl.removeEventListener('pointermove', onPointerMoveCanvas);
      domEl.removeEventListener('pointerdown', onPointerDownCanvas);
      window.removeEventListener('pointerup', onPointerUpCanvas);
      domEl.removeEventListener('wheel', onWheelCanvas);
      window.removeEventListener('resize', onResize);

      boardGeo.dispose();
      prongGeo.dispose();
      bandGeo.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      edgeRightMat.dispose();
      edgeLeftMat.dispose();
      edgeTopMat.dispose();
      edgeBottomMat.dispose();
      backMat.dispose();
      clipFrontMat.dispose();
      clipBackMat.dispose();
      bandMat.dispose();
      wireMat.dispose();
      if (wireMesh) wireMesh.geometry.dispose();
      textures.forEach((t) => t.dispose());
      frontMaterials.forEach((m) => m.dispose());
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
    }, [questions, maxIndex, minOffset, maxOffset, scheduleSnap, fromHome]);

  const question = questions[currentIndex] || questions[0];

  const exitVariants = {
    exit: (custom?: { direction?: number; nextStage?: Stage }) => {
      if (effectiveMotion === 'off') return { opacity: 0 };
      if (custom?.nextStage === 'home') return { opacity: 1, x: 0, scale: 1 };
      if (isDetaching || custom?.nextStage === 'nominees') {
        return { scale: 1.05, x: 0 };
      }
      const dir = custom?.direction ?? direction;
      return { x: dir >= 0 ? '-100vw' : '100vw' };
    },
  };

  return (
    <motion.div
      ref={rootRef}
      variants={exitVariants}
      initial={
        effectiveMotion === 'off' || fromHome
          ? { opacity: 1, x: 0, scale: 1 }
          : { x: direction >= 0 ? '100vw' : '-100vw', opacity: 1 }
      }
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit="exit"
      transition={
        effectiveMotion === 'off'
          ? { duration: 0.01 }
          : { duration: fromHome ? 0.45 : 0.8, ease: [0.22, 1, 0.36, 1] }
      }
      className={`${scopeId}-root fixed inset-0 z-20 overflow-hidden bg-[#FFFFFF] text-stone-950 select-none`}
    >
      <style>{`
        .${scopeId}-focus:focus-visible {
          outline: 2px solid #111111;
          outline-offset: 2px;
        }
        .${scopeId}-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 4px;
          border-radius: 999px;
          background: #E5E4DF;
          outline: none;
          cursor: pointer;
        }
        .${scopeId}-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 13px;
          height: 13px;
          border-radius: 999px;
          background: #111111;
          border: 2px solid #FFFFFF;
          box-shadow: 0 1px 4px rgba(17,17,17,0.28);
          cursor: pointer;
        }
        .${scopeId}-slider::-moz-range-thumb {
          width: 13px;
          height: 13px;
          border-radius: 999px;
          background: #111111;
          border: 2px solid #FFFFFF;
          box-shadow: 0 1px 4px rgba(17,17,17,0.28);
          cursor: pointer;
        }
      `}</style>

      {/* Full-Viewport Three.js WebGL Stage */}
      <div
        ref={mountRef}
        role="region"
        aria-label="3D suspended award prints gallery — drag horizontally or scroll to explore"
        className="absolute inset-0 z-10 h-full w-full"
        style={{
          cursor: isDraggingUI ? 'grabbing' : 'grab',
          touchAction: 'pan-y',
        }}
      />

      {/* Top Bar: Upper-Left Wordmark + Upper-Right Camera Trigger & Frosted Counter */}
      <motion.header
        initial={
          fromHome && effectiveMotion !== 'off'
            ? { opacity: 0, y: -12 }
            : false
        }
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.45,
          delay: fromHome ? 0.06 : 0,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between px-5 py-4 sm:px-9 sm:py-6"
      >
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Back to Spiral Home"
          className={`${scopeId}-focus pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-900/10 bg-white/92 px-4 py-1.5 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-stone-900 shadow-[0_2px_10px_rgba(0,0,0,0.03)] backdrop-blur-md transition hover:border-stone-400 cursor-pointer`}
        >
          <span>JAYPEE WRAPPED</span>
        </button>

        <div className="pointer-events-auto relative flex items-center gap-2">
          <button
            type="button"
            aria-expanded={settingsOpen}
            aria-controls={`${scopeId}-camera-panel`}
            aria-label="Camera settings"
            onClick={() => setSettingsOpen((v) => !v)}
            className={`${scopeId}-focus inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-md transition cursor-pointer ${
              settingsOpen
                ? 'border-stone-950 bg-stone-950 text-white'
                : 'border-stone-900/10 bg-stone-200/65 text-stone-800 hover:bg-stone-200/90'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span className="hidden sm:inline">Camera</span>
          </button>

          <div
            aria-live="polite"
            aria-label={`Award ${question.index} of ${questions.length}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-900/10 bg-stone-200/65 px-4 py-1.5 font-mono-tabular text-[11px] font-medium tracking-[0.1em] text-stone-900 backdrop-blur-md"
          >
            <span>{padTwo(question.index)}</span>
            <span className="text-stone-500">—</span>
            <span>{padTwo(questions.length)}</span>
          </div>

          {settingsOpen && (
            <div
              id={`${scopeId}-camera-panel`}
              role="dialog"
              aria-label="Camera settings"
              className="absolute right-0 top-[calc(100%+10px)] z-50 w-[268px] sm:w-[280px] rounded-2xl border border-stone-900/12 bg-white/95 p-3.5 text-stone-900 shadow-[0_18px_40px_-10px_rgba(17,17,17,0.18)] backdrop-blur-xl"
            >
              <div className="mb-3 flex items-center justify-between border-b border-stone-200/80 pb-2">
                <span className="text-xs font-semibold tracking-tight">
                  Camera settings
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCameraCfg(DEFAULT_CAMERA)}
                    className={`${scopeId}-focus rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 font-mono-tabular text-[10px] text-stone-700 hover:bg-stone-200 cursor-pointer`}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    aria-label="Close camera settings"
                    className={`${scopeId}-focus inline-flex h-5 w-5 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer`}
                  >
                    ×
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <label htmlFor={`${scopeId}-pan`} className="text-stone-600">
                      Camera pan
                    </label>
                    <span className="font-mono-tabular text-stone-500">
                      {cameraCfg.pan > 0 ? `+${cameraCfg.pan}` : cameraCfg.pan}
                    </span>
                  </div>
                  <input
                    id={`${scopeId}-pan`}
                    type="range"
                    min={-100}
                    max={100}
                    step={4}
                    value={cameraCfg.pan}
                    onChange={(e) =>
                      setCameraCfg((p) => ({ ...p, pan: Number(e.target.value) }))
                    }
                    className={`${scopeId}-slider`}
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <label htmlFor={`${scopeId}-elev`} className="text-stone-600">
                      Camera elevation
                    </label>
                    <span className="font-mono-tabular text-stone-500">
                      {cameraCfg.elevation > 0
                        ? `+${cameraCfg.elevation}`
                        : cameraCfg.elevation}
                    </span>
                  </div>
                  <input
                    id={`${scopeId}-elev`}
                    type="range"
                    min={-80}
                    max={80}
                    step={4}
                    value={cameraCfg.elevation}
                    onChange={(e) =>
                      setCameraCfg((p) => ({
                        ...p,
                        elevation: Number(e.target.value),
                      }))
                    }
                    className={`${scopeId}-slider`}
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <label htmlFor={`${scopeId}-fov`} className="text-stone-600">
                      Perspective FOV
                    </label>
                    <span className="font-mono-tabular text-stone-500">
                      {cameraCfg.fov}°
                    </span>
                  </div>
                  <input
                    id={`${scopeId}-fov`}
                    type="range"
                    min={22}
                    max={50}
                    step={1}
                    value={cameraCfg.fov}
                    onChange={(e) =>
                      setCameraCfg((p) => ({ ...p, fov: Number(e.target.value) }))
                    }
                    className={`${scopeId}-slider`}
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <label htmlFor={`${scopeId}-scale`} className="text-stone-600">
                      Print scale
                    </label>
                    <span className="font-mono-tabular text-stone-500">
                      {cameraCfg.scale.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id={`${scopeId}-scale`}
                    type="range"
                    min={0.75}
                    max={1.25}
                    step={0.05}
                    value={cameraCfg.scale}
                    onChange={(e) =>
                      setCameraCfg((p) => ({
                        ...p,
                        scale: Number(e.target.value),
                      }))
                    }
                    className={`${scopeId}-slider`}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-stone-600">Motion</span>
                    {prefersReducedMotion && (
                      <span className="font-mono-tabular text-[10px] text-amber-700">
                        Reduced by OS
                      </span>
                    )}
                  </div>
                  <div
                    role="group"
                    aria-label="Gallery motion mode"
                    className="grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-0.5"
                  >
                    {(['smooth', 'restrained', 'off'] as MotionMode[]).map(
                      (mode) => {
                        const active = effectiveMotion === mode;
                        const disabled =
                          prefersReducedMotion && mode !== 'off';
                        return (
                          <button
                            key={mode}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              setCameraCfg((p) => ({ ...p, motion: mode }))
                            }
                            className={`${scopeId}-focus rounded-md py-1 text-[11px] capitalize transition ${
                              active
                                ? 'bg-white font-semibold text-stone-950 shadow-xs'
                                : 'text-stone-500 hover:text-stone-900'
                            } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            {mode}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.header>

      {/* Left Upper Editorial Block (Farline hierarchy: Massive Anton + Rule + Quiet Gray Copy) */}
      <main className="pointer-events-none relative z-30 flex flex-col items-start px-5 pt-18 sm:px-9 sm:pt-24 max-w-[300px] sm:max-w-[340px]">
        <motion.div
          initial={
            fromHome && effectiveMotion !== 'off'
              ? { opacity: 0, x: -18 }
              : false
          }
          animate={{
            x: isDetaching && effectiveMotion !== 'off' ? -36 : 0,
            opacity: isDetaching ? 0.35 : 1,
          }}
          transition={
            effectiveMotion === 'off'
              ? { duration: 0.01 }
              : {
                  duration: 0.48,
                  delay: fromHome && !isDetaching ? 0.1 : 0,
                  ease: [0.22, 1, 0.36, 1],
                }
          }
          className="pointer-events-auto flex flex-col items-start"
        >
          <h1
            className="font-condensed uppercase text-stone-950 break-words"
            style={{
              fontSize: isPhone
                ? 'clamp(2.5rem, 11vw, 3.4rem)'
                : 'clamp(3.2rem, 5.4vw, 5.2rem)',
              lineHeight: 0.89,
              letterSpacing: '-0.015em',
            }}
          >
            {question.shortTitle}
          </h1>

          <div className="my-3 sm:my-4 h-[1px] w-8 bg-stone-300" />

          <p className="text-[13px] sm:text-[14px] leading-relaxed text-stone-500">
            {question.title}
            {!isPhone && question.subtitle ? ` — ${question.subtitle}` : ''}
          </p>

          <p className="mt-1.5 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-stone-400">
            {question.emoji} &nbsp;•&nbsp; {question.totalVotes} VOTES &nbsp;•&nbsp;{' '}
            {question.totalUniqueNominees} NOMINATED
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRevealNominees}
              className={`${scopeId}-focus group inline-flex items-center gap-2 rounded-full bg-stone-950 px-4 py-2 sm:px-5 sm:py-2.5 text-xs font-semibold tracking-wide text-white shadow-[0_12px_26px_-8px_rgba(0,0,0,0.35)] transition hover:scale-[1.03] hover:bg-stone-800 cursor-pointer`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300 transition-transform duration-300 group-hover:rotate-12" />
              <span>Reveal Nominees</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              className={`${scopeId}-focus inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white/90 px-3.5 py-2 sm:py-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-600 backdrop-blur-xs transition hover:border-stone-400 hover:text-stone-950 cursor-pointer`}
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Prev</span>
            </button>
          </div>
        </motion.div>
      </main>
    </motion.div>
  );
};
