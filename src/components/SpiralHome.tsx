import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { ArrowRight, Settings2, Sparkles } from 'lucide-react';
import { AWARDS_DATA } from '../data/awardsData';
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
  getFarlineCameraPose,
  getWirePoint,
  wireTFromRel,
} from '../utils/farlineGeometry';

interface SpiralHomeProps {
  onStart: () => void;
  onOpenSettings: () => void;
  isModalOpen?: boolean;
  fromStage?: Stage;
}

const TURNS = 2.1;
const LAUNCH_DURATION_MS = 2300;

function getSpiralPoint(t: number, target: THREE.Vector3): THREE.Vector3 {
  const angle = t * TURNS * Math.PI * 2 - Math.PI * 0.25;
  const radius = 0.12 + Math.pow(t, 1.38) * 9.8;
  const x = Math.cos(angle) * radius * 1.18;
  const y = Math.sin(angle) * radius * 0.88;
  const z = -18 + Math.pow(t, 1.15) * 23;
  return target.set(x, y, z);
}

export const SpiralHome: React.FC<SpiralHomeProps> = ({
  onStart,
  onOpenSettings,
  isModalOpen = false,
  fromStage = 'home',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const whiteBgRef = useRef<HTMLDivElement>(null);
  const [hoveredQ, setHoveredQ] = useState<Question | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);

  const launchStartRef = useRef<number | null>(null);
  const hasCalledStartRef = useRef(false);
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;

  const isModalOpenRef = useRef(isModalOpen);
  isModalOpenRef.current = isModalOpen;

  const pointerRef = useRef({ x: 0, y: 0, ndcX: 0, ndcY: 0 });
  const scrollBoostRef = useRef(0);

  const triggerStart = () => {
    if (launchStartRef.current !== null) return;
    launchStartRef.current = performance.now();
    setIsLaunching(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isModalOpenRef.current) return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'BUTTON')
        ) {
          return;
        }
        e.preventDefault();
        triggerStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const questions = AWARDS_DATA.questions;
    const totalCards = questions.length * 2;
    const leadIdealU = 0.86;

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const fogDark = new THREE.Color('#000000');
    const fogLight = new THREE.Color('#ffffff');
    const fog = new THREE.Fog('#000000', 18, 42);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    camera.position.set(0, 0, 15.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    // Gallery lighting matching FarlineQuestion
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

    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(1, -4.35, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    // Identical thick cream/birch board geometry & clothespin anchored at (0,0,0)
    const boardGeo = new THREE.BoxGeometry(BOARD_W, BOARD_H, BOARD_D);
    boardGeo.translate(BOARD_W * (0.5 - CLIP_ANCHOR_X), -BOARD_H * 0.5, 0);

    const prongGeo = new THREE.BoxGeometry(0.11, 0.44, 0.06);
    const bandGeo = new THREE.BoxGeometry(0.125, 0.065, 0.16);

    const festiveAsset = STATIC_ASSETS.find((a) =>
      a.filename.toLowerCase().includes('istock')
    );

    const textures = questions.map((q) => createBoardTexture(q, null));
    let cancelled = false;

    interface CardNode {
      index: number;
      group: THREE.Group;
      boardMesh: THREE.Mesh;
      frontMat: THREE.MeshBasicMaterial;
      nodeMats: THREE.Material[];
      baseOffset: number;
      question: Question;
    }

    const nodes: CardNode[] = [];
    for (let i = 0; i < totalCards; i++) {
      const q = questions[i % questions.length];
      const frontMat = new THREE.MeshBasicMaterial({
        map: textures[q.index - 1],
        transparent: true,
      });
      const edgeRightMat = new THREE.MeshStandardMaterial({
        color: 0xddd4bf,
        roughness: 0.72,
        metalness: 0.02,
        transparent: true,
      });
      const edgeLeftMat = new THREE.MeshStandardMaterial({
        color: 0xd0c6b0,
        roughness: 0.75,
        metalness: 0.02,
        transparent: true,
      });
      const edgeTopMat = new THREE.MeshStandardMaterial({
        color: 0xe8e0cd,
        roughness: 0.65,
        metalness: 0.02,
        transparent: true,
      });
      const edgeBottomMat = new THREE.MeshStandardMaterial({
        color: 0xc8bea8,
        roughness: 0.8,
        metalness: 0.02,
        transparent: true,
      });
      const backMat = new THREE.MeshStandardMaterial({
        color: 0xebe6da,
        roughness: 0.85,
        transparent: true,
      });
      const clipFrontMat = new THREE.MeshStandardMaterial({
        color: 0xd1c4a6,
        roughness: 0.52,
        metalness: 0.15,
        transparent: true,
      });
      const clipBackMat = new THREE.MeshStandardMaterial({
        color: 0xbcae8d,
        roughness: 0.58,
        metalness: 0.15,
        transparent: true,
      });
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0x786e5a,
        roughness: 0.35,
        metalness: 0.65,
        transparent: true,
      });

      const group = new THREE.Group();
      const boardMesh = new THREE.Mesh(boardGeo, [
        edgeRightMat,
        edgeLeftMat,
        edgeTopMat,
        edgeBottomMat,
        frontMat,
        backMat,
      ]);
      boardMesh.castShadow = true;
      boardMesh.receiveShadow = true;
      boardMesh.userData = { question: q };
      group.add(boardMesh);

      const clipGroup = new THREE.Group();
      const frontProng = new THREE.Mesh(prongGeo, clipFrontMat);
      frontProng.position.set(0, 0.08, 0.062);
      const backProng = new THREE.Mesh(prongGeo, clipBackMat);
      backProng.position.set(0, 0.08, -0.062);
      const springBand = new THREE.Mesh(bandGeo, bandMat);
      springBand.position.set(0, 0.12, 0);
      clipGroup.add(frontProng, backProng, springBand);
      group.add(clipGroup);

      scene.add(group);
      nodes.push({
        index: i,
        group,
        boardMesh,
        frontMat,
        nodeMats: [
          frontMat,
          edgeRightMat,
          edgeLeftMat,
          edgeTopMat,
          edgeBottomMat,
          backMat,
          clipFrontMat,
          clipBackMat,
          bandMat,
        ],
        baseOffset: (leadIdealU - i / totalCards + 1) % 1,
        question: q,
      });
    }

    if (festiveAsset) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        questions.forEach((q, idx) => {
          if (q.index % 5 === 0) {
            const newTex = createBoardTexture(q, img);
            textures[idx].dispose();
            textures[idx] = newTex;
            nodes.forEach((n) => {
              if (n.question.index === q.index) {
                n.frontMat.map = newTex;
                n.frontMat.needsUpdate = true;
              }
            });
          }
        });
      };
      img.src = festiveAsset.url;
    }

    // Dynamic wire (thin line in spiral, seamlessly thickening to Farline TubeGeometry on uncoil)
    const wireSegments = 64;
    const wirePositions = new Float32Array((wireSegments + 1) * 3);
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.BufferAttribute(wirePositions, 3));
    const wireDarkCol = new THREE.Color('#a8a29e');
    const wireLightCol = new THREE.Color(0x3b3a36);
    const wireLineMat = new THREE.LineBasicMaterial({
      color: wireDarkCol.clone(),
      transparent: true,
      opacity: 0.75,
    });
    const wireLine = new THREE.Line(wireGeo, wireLineMat);
    scene.add(wireLine);

    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0x3b3a36,
      transparent: true,
      opacity: 0,
    });
    let tubeMesh: THREE.Mesh | null = null;

    // Subtle wind-streak particles during flight
    const windCount = 80;
    const windGeo = new THREE.BufferGeometry();
    const windPositions = new Float32Array(windCount * 3);
    for (let i = 0; i < windCount; i++) {
      windPositions[i * 3] = (Math.random() - 0.5) * 24;
      windPositions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      windPositions[i * 3 + 2] = -8 + Math.random() * 18;
    }
    windGeo.setAttribute('position', new THREE.BufferAttribute(windPositions, 3));
    const windMat = new THREE.PointsMaterial({
      color: '#fde68a',
      size: 0.075,
      transparent: true,
      opacity: 0,
    });
    const windPoints = new THREE.Points(windGeo, windMat);
    scene.add(windPoints);

    const raycaster = new THREE.Raycaster();
    const mouseVec = new THREE.Vector2();

    let rafId = 0;
    let phase = 0;
    let lastNow = performance.now();

    let launchSnapshot: {
      leadStartIdx: number;
      uLead: number;
      idleCamX: number;
      idleCamY: number;
      idleCamRotZ: number;
    } | null = null;

    let idleCamX = 0;
    let idleCamY = 0;

    const tmpSpiral = new THREE.Vector3();
    const tmpLine = new THREE.Vector3();
    const tmpPos = new THREE.Vector3();
    const tmpLook = new THREE.Vector3();
    const startLook = new THREE.Vector3(0, 0, -2);
    const endLook = new THREE.Vector3();

    const setNodeOpacity = (node: CardNode, alpha: number) => {
      const a = clamp(alpha, 0, 1);
      const isOpaque = a >= 0.995;
      for (const m of node.nodeMats) {
        const mat = m as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        mat.opacity = a;
        mat.transparent = !isOpaque;
        mat.depthWrite = isOpaque || a > 0.2;
      }
    };

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsedSec = now * 0.001;

      let launchP = 0;
      let rawP = 0;
      if (launchStartRef.current !== null) {
        if (!launchSnapshot) {
          const u0 = (nodes[0].baseOffset + phase) % 1;
          const leadStartIdx = u0 >= 0.5 ? 0 : questions.length;
          const uLead = (nodes[leadStartIdx].baseOffset + phase) % 1;
          launchSnapshot = {
            leadStartIdx,
            uLead,
            idleCamX,
            idleCamY,
            idleCamRotZ: pointerRef.current.x * -0.02,
          };
        }

        rawP = Math.min(1, (now - launchStartRef.current) / LAUNCH_DURATION_MS);
        launchP =
          rawP < 0.5
            ? 4 * rawP * rawP * rawP
            : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

        if (rawP >= 1 && !hasCalledStartRef.current) {
          hasCalledStartRef.current = true;
          onStartRef.current();
        }
      }

      if (launchStartRef.current === null) {
        scrollBoostRef.current *= 0.92;
        phase = (phase + dt * (0.012 + scrollBoostRef.current)) % 1;
      }

      const uncoil = launchP;
      const spinEase = 1 - Math.pow(1 - Math.min(1, rawP / 0.72), 3);

      // Background dark -> exact #FFFFFF + shadow floor fade in
      const bgRaw = Math.max(0, (launchP - 0.3) / 0.64);
      const bgBlend = Math.min(1, bgRaw * bgRaw * (3 - 2 * bgRaw));
      if (whiteBgRef.current) {
        whiteBgRef.current.style.opacity = String(bgBlend);
      }
      fog.color.lerpColors(fogDark, fogLight, bgBlend);
      fog.near = THREE.MathUtils.lerp(18, 55, bgBlend);
      fog.far = THREE.MathUtils.lerp(42, 120, bgBlend);
      floorMat.opacity = 0.085 * bgBlend;

      // Update wire from spiral -> exact Farline sagged wire [14.5 .. -3.2] (strictly monotonic, no duplicate points)
      const wAttr = wireGeo.getAttribute('position') as THREE.BufferAttribute;
      const curvePts: THREE.Vector3[] = [];
      const wtA = leadIdealU - 7.5 / totalCards;
      const wtB = leadIdealU + 1.2 / totalCards;
      const tAtA = wireTFromRel(7.5);
      const tAtB = wireTFromRel(-1.2);
      for (let i = 0; i <= wireSegments; i++) {
        const wt = i / wireSegments;
        getSpiralPoint(wt, tmpSpiral);
        let tWire: number;
        if (wt < wtA) {
          tWire = 14.5 - (wt / wtA) * (14.5 - tAtA);
        } else if (wt <= wtB) {
          tWire = wireTFromRel((leadIdealU - wt) * totalCards);
        } else {
          tWire = tAtB - ((wt - wtB) / (1 - wtB)) * (tAtB - -3.2);
        }
        getWirePoint(tWire, DEFAULT_WIRE_SAG, tmpLine);
        tmpPos.lerpVectors(tmpSpiral, tmpLine, uncoil);
        wAttr.setXYZ(i, tmpPos.x, tmpPos.y, tmpPos.z);
        if (uncoil > 0.45) {
          curvePts.push(tmpPos.clone());
        }
      }
      wAttr.needsUpdate = true;
      wireLineMat.color.lerpColors(wireDarkCol, wireLightCol, bgBlend);
      wireLineMat.opacity = THREE.MathUtils.lerp(0.75, 0, Math.max(0, (uncoil - 0.6) / 0.35));

      if (uncoil > 0.45 && curvePts.length > 2) {
        const tubeAlpha = clamp((uncoil - 0.45) / 0.45, 0, 1);
        tubeMat.opacity = tubeAlpha;
        tubeMat.transparent = tubeAlpha < 0.995;
        const curve = new THREE.CatmullRomCurve3(curvePts);
        const nextTubeGeo = new THREE.TubeGeometry(curve, 64, 0.014, 6, false);
        if (tubeMesh) {
          tubeMesh.geometry.dispose();
          tubeMesh.geometry = nextTubeGeo;
          tubeMesh.visible = true;
        } else {
          tubeMesh = new THREE.Mesh(nextTubeGeo, tubeMat);
          scene.add(tubeMesh);
        }
      } else if (tubeMesh) {
        tubeMesh.visible = false;
      }

      const breezeFade = 1 - launchP;
      const windAmp = (0.024 + Math.sin(launchP * Math.PI) * 0.18) * breezeFade;

      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];

        if (!launchSnapshot) {
          const t = (node.baseOffset + phase) % 1;
          getSpiralPoint(t, tmpSpiral);
          node.group.position.copy(tmpSpiral);

          const spiralScale = (0.1 + Math.pow(t, 1.25) * 1.32) * 0.31;
          node.group.scale.setScalar(spiralScale);

          const angle = t * TURNS * Math.PI * 2 - Math.PI * 0.25;
          const gentleSpiralTilt = Math.sin(angle) * 0.24;
          const breeze = Math.sin(elapsedSec * 1.8 + i * 0.7) * windAmp;
          const twist = Math.cos(elapsedSec * 1.4 + i * 0.5) * windAmp * 0.6;
          node.group.rotation.set(twist, breeze * 0.45, gentleSpiralTilt + breeze);

          let alpha = 1;
          if (t < 0.1) alpha = t / 0.1;
          else if (t > 0.92) alpha = Math.max(0, (1 - t) / 0.08);
          setNodeOpacity(node, alpha);
          node.group.visible = alpha > 0.02;
        } else {
          const { leadStartIdx, uLead } = launchSnapshot;
          const relIdx = (i - leadStartIdx + totalCards) % totalCards;
          const signedOrder =
            relIdx <= questions.length ? relIdx : relIdx - totalCards;

          const uStart = uLead - signedOrder / totalCards;
          const deltaU = leadIdealU - uLead;
          const uCurr = clamp(uStart + deltaU * spinEase, 0.005, 0.995);

          getSpiralPoint(uCurr, tmpSpiral);

          const targetT =
            signedOrder < 0
              ? wireTFromRel(signedOrder * 1.3 - 0.5)
              : wireTFromRel(signedOrder);
          getWirePoint(targetT, DEFAULT_WIRE_SAG, tmpLine);

          tmpPos.lerpVectors(tmpSpiral, tmpLine, uncoil);
          node.group.position.copy(tmpPos);

          const spiralScale = (0.1 + Math.pow(uCurr, 1.25) * 1.32) * 0.31;
          node.group.scale.setScalar(
            THREE.MathUtils.lerp(spiralScale, 1.0, uncoil)
          );

          const angle = uCurr * TURNS * Math.PI * 2 - Math.PI * 0.25;
          const gentleSpiralTilt = Math.sin(angle) * 0.24;
          const breeze =
            Math.sin(elapsedSec * (1.8 + launchP * 3.5) + i * 0.7) * windAmp;
          const twist =
            Math.cos(elapsedSec * (1.4 + launchP * 2.8) + i * 0.5) *
            windAmp *
            0.6;

          const ry = THREE.MathUtils.lerp(breeze * 0.45, BOARD_YAW, uncoil);
          const rz = THREE.MathUtils.lerp(gentleSpiralTilt + breeze, 0, uncoil);
          const rx = twist * breezeFade;
          node.group.rotation.set(rx, ry, rz);

          let startAlpha = 1;
          if (uStart < 0.1) startAlpha = Math.max(0, uStart / 0.1);
          else if (uStart > 0.92) startAlpha = Math.max(0, (1 - uStart) / 0.08);

          const isFinalBoard = signedOrder >= 0 && signedOrder <= 7;
          const alpha = isFinalBoard
            ? THREE.MathUtils.lerp(startAlpha, 1, Math.min(1, launchP * 1.45))
            : startAlpha * Math.max(0, 1 - launchP * 2.2);

          setNodeOpacity(node, alpha);
          node.group.visible = alpha > 0.015;
        }
      }

      // Camera blends cleanly into FarlineQuestion's exact camera pose & FOV
      if (!launchSnapshot) {
        const targetX = pointerRef.current.x * 0.55;
        const targetY = -pointerRef.current.y * 0.4;
        idleCamX += (targetX - idleCamX) * 0.05;
        idleCamY += (targetY - idleCamY) * 0.05;
        camera.position.set(idleCamX, idleCamY, 15.2);
        camera.lookAt(startLook);
        camera.rotation.z = pointerRef.current.x * -0.02;
      } else {
        const pose = getFarlineCameraPose(width / height, 32, 0, 0);
        const swoop = Math.sin(launchP * Math.PI);

        const nextFov = THREE.MathUtils.lerp(46, pose.fov, uncoil);
        if (Math.abs(camera.fov - nextFov) > 0.01) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }

        const cx =
          THREE.MathUtils.lerp(launchSnapshot.idleCamX, pose.camX, uncoil) -
          swoop * 1.1;
        const cy =
          THREE.MathUtils.lerp(launchSnapshot.idleCamY, pose.camY, uncoil) -
          swoop * 0.45;
        const cz = THREE.MathUtils.lerp(15.2, pose.camZ, uncoil) - swoop * 1.9;
        camera.position.set(cx, cy, cz);

        endLook.set(pose.lookX, pose.lookY, 0);
        tmpLook.lerpVectors(startLook, endLook, uncoil);
        camera.lookAt(tmpLook);
        camera.rotation.z +=
          THREE.MathUtils.lerp(launchSnapshot.idleCamRotZ, 0, uncoil) +
          swoop * -0.08;

        windMat.opacity = swoop * 0.5;
        const posAttr = windGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < windCount; i++) {
          let wx = posAttr.getX(i) - dt * (12 + launchP * 20);
          let wy = posAttr.getY(i) - dt * (4 + launchP * 7);
          if (wx < -12) wx = 12;
          if (wy < -8) wy = 8;
          posAttr.setXY(i, wx, wy);
        }
        posAttr.needsUpdate = true;
      }

      if (launchStartRef.current === null) {
        mouseVec.set(pointerRef.current.ndcX, pointerRef.current.ndcY);
        raycaster.setFromCamera(mouseVec, camera);
        const hits = raycaster.intersectObjects(
          nodes.map((n) => n.boardMesh),
          false
        );
        if (hits.length > 0) {
          const hitQ = hits[0].object.userData.question as Question;
          setHoveredQ((prev) => (prev?.id === hitQ.id ? prev : hitQ));
          container.style.cursor = 'pointer';
        } else {
          setHoveredQ((prev) => (prev ? null : prev));
          container.style.cursor = 'default';
        }
      }

      renderer.render(scene, camera);

      if (rawP < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      boardGeo.dispose();
      prongGeo.dispose();
      bandGeo.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      wireGeo.dispose();
      wireLineMat.dispose();
      tubeMat.dispose();
      if (tubeMesh) tubeMesh.geometry.dispose();
      windGeo.dispose();
      windMat.dispose();
      textures.forEach((t) => t.dispose());
      nodes.forEach((n) => n.nodeMats.forEach((m) => m.dispose()));
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerRef.current = { x: ndcX, y: -ndcY, ndcX, ndcY };
  };

  const handleWheel = (e: React.WheelEvent) => {
    scrollBoostRef.current = Math.min(
      0.06,
      scrollBoostRef.current + Math.abs(e.deltaY) * 0.00012
    );
  };

  return (
    <motion.div
      initial={fromStage !== 'home' ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: isLaunching ? 0.3 : 0.45, ease: 'easeOut' }}
      onMouseMove={handleMouseMove}
      onWheel={handleWheel}
      className={`fixed inset-0 z-30 overflow-hidden bg-black text-white select-none ${
        isLaunching ? 'pointer-events-none' : ''
      }`}
    >
      <div
        ref={whiteBgRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#FFFFFF]"
        style={{ opacity: 0 }}
      />

      <div
        ref={mountRef}
        onClick={() => hoveredQ && triggerStart()}
        className="absolute inset-0 h-full w-full"
      />

      <motion.div
        animate={{ opacity: isLaunching ? 0 : 1, y: isLaunching ? -20 : 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 sm:px-10"
      >
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium tracking-[0.18em] text-stone-200 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>JAYPEE WRAPPED • 2026</span>
        </div>

        <button
          onClick={onOpenSettings}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium tracking-[0.12em] text-stone-300 backdrop-blur-md transition hover:border-white/30 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Settings2 className="h-3.5 w-3.5" />
          <span>MEDIA & SETTINGS</span>
        </button>
      </motion.div>

      <div className="pointer-events-none relative z-20 flex h-full w-full flex-col items-center justify-center px-6 text-center">
        <motion.div
          animate={
            isLaunching
              ? { scale: 0.85, y: -18, opacity: 0 }
              : { scale: 1, y: 0, opacity: 1 }
          }
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto flex max-w-sm flex-col items-center rounded-3xl bg-black/55 px-7 py-6 backdrop-blur-md ring-1 ring-white/12 shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        >
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.26em] text-amber-300/90">
            30 Awards • 41 Voices • 29 Teammates
          </span>

          <h1 className="mt-2.5 font-condensed text-5xl uppercase leading-[0.9] tracking-tight text-white sm:text-6xl">
            JAYPEE WRAPPED
          </h1>
          <p className="mt-1.5 font-serif-editorial text-xl italic text-stone-300 sm:text-2xl">
            The 2026 Annual Team Awards
          </p>

          <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-stone-300/80">
            Follow the wire through all 30 award categories — one print, one reveal at a time.
          </p>

          <button
            onClick={triggerStart}
            className="group mt-5 inline-flex items-center gap-3 rounded-full bg-white px-7 py-3.5 text-sm font-semibold tracking-wide text-stone-950 shadow-[0_10px_35px_rgba(255,255,255,0.2)] transition-all duration-300 hover:scale-[1.04] hover:bg-amber-200 cursor-pointer"
          >
            <span>Begin the Journey</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>

          <span className="mt-3.5 font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-stone-500">
            Click or press → to fly in
          </span>
        </motion.div>
      </div>

      {hoveredQ && !isLaunching && (
        <div className="pointer-events-none absolute bottom-7 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/85 px-5 py-2 text-xs text-white backdrop-blur-md shadow-xl">
          <span>{hoveredQ.emoji}</span>
          <span className="ml-2 font-semibold">{hoveredQ.title}</span>
          <span className="mx-2 text-stone-500">•</span>
          <span className="text-amber-300 font-mono-tabular">
            Q{String(hoveredQ.index).padStart(2, '0')}
          </span>
        </div>
      )}
    </motion.div>
  );
};
