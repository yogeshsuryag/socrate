import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface CairnScene3DProps {
  theme: "light" | "dark";
}

export default function CairnScene3D({ theme }: CairnScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 460;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = theme === "dark" ? 1.15 : 1.05;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.3, 8.2);

    // Palette synced to light / dark theme
    const isDark = theme === "dark";
    const stoneColor = isDark ? 0x222733 : 0xe9edf2;
    const stoneColorMid = isDark ? 0x2b3140 : 0xdde3ec;
    const accentColor = isDark ? 0x36a9ae : 0x0f6266;
    const cardColor = isDark ? 0x1a1e28 : 0xffffff;
    const lineColor = isDark ? 0x3a4354 : 0xc5cdd8;

    // Studio lighting
    const ambient = new THREE.AmbientLight(0xffffff, isDark ? 0.75 : 1.15);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, isDark ? 1.6 : 1.5);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(accentColor, isDark ? 1.4 : 0.9);
    rimLight.position.set(-6, 2, -4);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xffffff, isDark ? 0.6 : 0.8, 20);
    fillLight.position.set(0, -4, 4);
    scene.add(fillLight);

    // Root sculptural group for gentle pointer parallax
    const root = new THREE.Group();
    scene.add(root);

    const floaters: {
      obj: THREE.Object3D;
      baseY: number;
      baseRotX: number;
      baseRotY: number;
      speed: number;
      amp: number;
      phase: number;
    }[] = [];

    // 1. Central floating Cairn stones (3 smooth rounded pebbles stacked in space)
    const createStone = (
      rx: number,
      ry: number,
      rz: number,
      y: number,
      color: number,
      roughness: number,
      metalness: number,
      phase: number
    ) => {
      const geo = new THREE.SphereGeometry(1, 48, 32);
      geo.scale(rx, ry, rz);
      const mat = new THREE.MeshPhysicalMaterial({
        color,
        roughness,
        metalness,
        clearcoat: 0.25,
        clearcoatRoughness: 0.4,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, y, 0);
      root.add(mesh);
      floaters.push({
        obj: mesh,
        baseY: y,
        baseRotX: 0.08,
        baseRotY: phase * 0.4,
        speed: 0.75,
        amp: 0.09,
        phase,
      });
      return mesh;
    };

    createStone(1.55, 0.46, 1.25, -1.15, stoneColor, 0.42, 0.08, 0);
    createStone(1.12, 0.38, 0.94, -0.1, stoneColorMid, 0.38, 0.1, 1.4);
    createStone(0.72, 0.32, 0.64, 0.85, accentColor, 0.26, 0.18, 2.7);

    // 2. Floating learning cards / curriculum slabs orbiting the Cairn
    const cardSpecs = [
      { pos: [-2.35, 0.95, -0.45], rot: [0.12, 0.35, -0.06], size: [1.18, 0.72, 0.07], phase: 0.6 },
      { pos: [2.3, 0.55, 0.25], rot: [-0.08, -0.38, 0.05], size: [1.22, 0.74, 0.07], phase: 2.1 },
      { pos: [-1.95, -0.95, 0.65], rot: [-0.1, 0.28, 0.04], size: [1.05, 0.64, 0.07], phase: 3.4 },
      { pos: [2.05, -1.05, -0.6], rot: [0.08, -0.25, -0.05], size: [1.1, 0.66, 0.07], phase: 4.5 },
    ];

    const cardPositions: THREE.Vector3[] = [];
    for (const spec of cardSpecs) {
      const geo = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
      const mat = new THREE.MeshPhysicalMaterial({
        color: cardColor,
        roughness: 0.22,
        metalness: 0.05,
        transmission: isDark ? 0.18 : 0.08,
        transparent: true,
        opacity: isDark ? 0.92 : 0.96,
      });
      const card = new THREE.Mesh(geo, mat);
      card.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      card.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);

      // Subtle teal accent bar on each floating card
      const barGeo = new THREE.BoxGeometry(spec.size[0] * 0.42, 0.065, 0.015);
      const barMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3 });
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(-spec.size[0] * 0.2, spec.size[1] * 0.2, spec.size[2] / 2 + 0.01);
      card.add(bar);

      // Secondary neutral line on card
      const lineGeo = new THREE.BoxGeometry(spec.size[0] * 0.66, 0.04, 0.012);
      const lineMat = new THREE.MeshStandardMaterial({ color: lineColor, roughness: 0.5 });
      const lineMesh = new THREE.Mesh(lineGeo, lineMat);
      lineMesh.position.set(-spec.size[0] * 0.08, -0.02, spec.size[2] / 2 + 0.01);
      card.add(lineMesh);

      root.add(card);
      cardPositions.push(new THREE.Vector3(spec.pos[0], spec.pos[1], spec.pos[2]));
      floaters.push({
        obj: card,
        baseY: spec.pos[1],
        baseRotX: spec.rot[0],
        baseRotY: spec.rot[1],
        speed: 0.65,
        amp: 0.14,
        phase: spec.phase,
      });
    }

    // 3. Skill-tree node spheres + subtle connecting filaments
    const nodePositions = [
      new THREE.Vector3(-1.3, 1.55, 0.5),
      new THREE.Vector3(1.35, 1.48, -0.35),
      new THREE.Vector3(0, 1.85, -0.15),
    ];
    const nodeGeo = new THREE.SphereGeometry(0.11, 24, 24);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.25,
      metalness: 0.15,
    });
    nodePositions.forEach((p, idx) => {
      const m = new THREE.Mesh(nodeGeo, nodeMat);
      m.position.copy(p);
      root.add(m);
      floaters.push({
        obj: m,
        baseY: p.y,
        baseRotX: 0,
        baseRotY: 0,
        speed: 0.9,
        amp: 0.11,
        phase: idx * 1.9,
      });
    });

    // Subtle thin ring orbit + connecting lines
    const ringGeo = new THREE.TorusGeometry(2.45, 0.008, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: lineColor,
      transparent: true,
      opacity: isDark ? 0.45 : 0.65,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.set(Math.PI * 0.44, 0.18, 0);
    root.add(ring);

    const filamentMat = new THREE.LineBasicMaterial({
      color: lineColor,
      transparent: true,
      opacity: isDark ? 0.38 : 0.55,
    });
    const apex = new THREE.Vector3(0, 0.85, 0);
    for (const target of [...cardPositions, ...nodePositions]) {
      const geo = new THREE.BufferGeometry().setFromPoints([apex, target]);
      root.add(new THREE.Line(geo, filamentMat));
    }

    // Pointer parallax state
    let targetX = 0;
    let targetY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetX = Math.max(-1, Math.min(1, nx)) * 0.22;
      targetY = Math.max(-1, Math.min(1, ny)) * 0.14;
    };
    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };
    container.addEventListener("pointermove", onPointerMove, { passive: true });
    container.addEventListener("pointerleave", onPointerLeave, { passive: true });

    // Resize observer
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      const t = clock.getElapsedTime();
      if (!prefersReduced) {
        root.rotation.y += (targetX - root.rotation.y) * 0.045;
        root.rotation.x += (targetY - root.rotation.x) * 0.045;
        ring.rotation.z = t * 0.06;

        for (const f of floaters) {
          f.obj.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * f.amp;
          f.obj.rotation.y = f.baseRotY + Math.sin(t * 0.4 + f.phase) * 0.06;
        }
      }
      renderer.render(scene, camera);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      renderer.dispose();
    };
  }, [theme]);

  if (webglFailed) {
    return (
      <div className="flex h-full min-h-[340px] w-full items-center justify-center rounded-2xl border border-border bg-secondary/40">
        <svg width="160" height="140" viewBox="0 0 160 140" fill="none" aria-hidden="true">
          <rect x="24" y="92" width="112" height="24" rx="12" className="fill-border" />
          <rect x="42" y="58" width="76" height="22" rx="11" className="fill-muted-foreground/30" />
          <rect x="58" y="26" width="44" height="20" rx="10" className="fill-primary" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-label="Interactive 3D floating Cairn stones and curriculum cards"
      className="relative h-[320px] w-full cursor-grab active:cursor-grabbing sm:h-[400px] lg:h-[460px]"
    />
  );
}
