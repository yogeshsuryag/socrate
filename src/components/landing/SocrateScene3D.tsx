import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface SocrateScene3DProps {
  theme: "light" | "dark";
}

/** Generate a subtle procedural travertine / unglazed ceramic grain map on an offscreen canvas */
function createCeramicTexture(baseHex: string, poreHex: string, streakHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle horizontal sedimentary travertine strata
    ctx.fillStyle = streakHex;
    for (let i = 0; i < 28; i++) {
      const y = (i * 9.3 + (i % 3) * 4) % 256;
      ctx.globalAlpha = 0.08 + (i % 4) * 0.03;
      ctx.fillRect(0, y, 256, 2 + (i % 3));
    }

    // Fine ceramic mineral speckles
    ctx.fillStyle = poreHex;
    for (let i = 0; i < 520; i++) {
      const x = (i * 73.13) % 256;
      const y = (i * 137.41) % 256;
      ctx.globalAlpha = 0.06 + (i % 5) * 0.025;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function SocrateScene3D({ theme }: SocrateScene3DProps) {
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
    renderer.toneMappingExposure = theme === "dark" ? 1.15 : 1.04;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0, 0.22, 8.3);

    const isDark = theme === "dark";

    // Direction 1: Museum pigments
    const ultramarine = isDark ? 0x6e8fff : 0x2146c7;
    const vermilion = isDark ? 0xf27b63 : 0xd95338;
    const viridian = isDark ? 0x32c4b0 : 0x0e8a7a;
    const ochre = isDark ? 0xe8b84e : 0xd49b2a;

    // Archival plate card surface + ink lines
    const cardStock = isDark ? 0x151925 : 0xfbf9f5;
    const cardEdge = isDark ? 0x2b3246 : 0xdfd8c9;
    const cardRule = isDark ? 0x454f6b : 0xb8b0a0;
    const threadColor = isDark ? 0x384159 : 0xcbc3b3;

    // Procedural travertine & ceramic maps
    const travertineTex = createCeramicTexture(
      isDark ? "#282C38" : "#EAE3D4",
      isDark ? "#191C26" : "#BFB6A4",
      isDark ? "#33394A" : "#DCD3C1"
    );
    const ceramicBisqueTex = createCeramicTexture(
      isDark ? "#313746" : "#F3EFE6",
      isDark ? "#202431" : "#C9C0AE",
      isDark ? "#3D4457" : "#E5DEC9"
    );

    // Museum gallery spotlighting (warm overhead key + cool skylight fill + gentle ochre bounce)
    const ambient = new THREE.AmbientLight(isDark ? 0xdbe3ff : 0xfffaf0, isDark ? 0.72 : 1.15);
    scene.add(ambient);

    const gallerySpot = new THREE.DirectionalLight(0xfff5e4, isDark ? 1.65 : 1.55);
    gallerySpot.position.set(4.5, 7.5, 5.5);
    scene.add(gallerySpot);

    const coolRim = new THREE.DirectionalLight(isDark ? 0x6e8fff : 0xd8e4ff, isDark ? 1.1 : 0.7);
    coolRim.position.set(-6, 3.5, -3.5);
    scene.add(coolRim);

    const warmBounce = new THREE.PointLight(ochre, isDark ? 0.8 : 0.45, 20);
    warmBounce.position.set(3.5, -4, 3.5);
    scene.add(warmBounce);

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

    // 1. Central museum sculpture — a balanced stack of matte travertine & unglazed ceramic stones with painted pigment bands
    const createSculptedStone = (
      rx: number,
      ry: number,
      rz: number,
      y: number,
      opts: {
        map?: THREE.CanvasTexture;
        color?: number;
        bandColor?: number;
        roughness: number;
        phase: number;
      }
    ) => {
      const group = new THREE.Group();
      group.position.set(0, y, 0);

      const stoneGeo = new THREE.SphereGeometry(1, 56, 36);
      stoneGeo.scale(rx, ry, rz);
      const stoneMat = new THREE.MeshStandardMaterial({
        map: opts.map ?? null,
        color: opts.color ?? 0xffffff,
        roughness: opts.roughness,
        metalness: 0.02,
      });
      const stoneMesh = new THREE.Mesh(stoneGeo, stoneMat);
      group.add(stoneMesh);

      if (opts.bandColor !== undefined) {
        // Painted museum pigment band inlaid around the stone waist
        const bandGeo = new THREE.TorusGeometry(1, 0.055, 16, 72);
        bandGeo.rotateX(Math.PI / 2);
        bandGeo.scale(rx * 0.995, 1, rz * 0.995);
        const bandMat = new THREE.MeshStandardMaterial({
          color: opts.bandColor,
          roughness: 0.62,
          metalness: 0.04,
        });
        const bandMesh = new THREE.Mesh(bandGeo, bandMat);
        group.add(bandMesh);
      }

      root.add(group);
      floaters.push({
        obj: group,
        baseY: y,
        baseRotX: 0.07,
        baseRotY: opts.phase * 0.3,
        speed: 0.68,
        amp: 0.075,
        phase: opts.phase,
      });
      return group;
    };

    // Base: Matte travertine stone with Ultramarine pigment band
    createSculptedStone(1.58, 0.45, 1.24, -1.18, {
      map: travertineTex,
      bandColor: ultramarine,
      roughness: 0.86,
      phase: 0,
    });

    // Middle: Unglazed ceramic bisque stone with Viridian pigment band
    createSculptedStone(1.12, 0.37, 0.94, -0.08, {
      map: ceramicBisqueTex,
      bandColor: viridian,
      roughness: 0.78,
      phase: 1.4,
    });

    // Apex: Matte terracotta-vermilion ceramic pebble
    createSculptedStone(0.68, 0.3, 0.6, 0.86, {
      color: vermilion,
      roughness: 0.68,
      phase: 2.7,
    });

    // Subtle Ochre brass meridian halo crowning the apex
    const haloGeo = new THREE.TorusGeometry(0.92, 0.018, 12, 80);
    const haloMat = new THREE.MeshStandardMaterial({
      color: ochre,
      roughness: 0.38,
      metalness: 0.45,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 0.86, 0);
    halo.rotation.set(Math.PI / 2.25, 0.18, 0);
    root.add(halo);
    floaters.push({
      obj: halo,
      baseY: 0.86,
      baseRotX: Math.PI / 2.25,
      baseRotY: 0.18,
      speed: 0.68,
      amp: 0.075,
      phase: 2.7,
    });

    // 2. Paper-thin archival editorial exhibition spec-cards orbiting the stacked-stone sculpture
    const cardSpecs = [
      { pos: [-2.42, 0.96, -0.42], rot: [0.1, 0.34, -0.04], size: [1.18, 0.74, 0.032], accent: ultramarine, phase: 0.6 },
      { pos: [2.38, 0.56, 0.24], rot: [-0.07, -0.36, 0.04], size: [1.22, 0.76, 0.032], accent: viridian, phase: 2.0 },
      { pos: [-2.0, -0.94, 0.62], rot: [-0.08, 0.26, 0.03], size: [1.08, 0.66, 0.032], accent: ochre, phase: 3.4 },
      { pos: [2.1, -1.04, -0.54], rot: [0.07, -0.24, -0.04], size: [1.12, 0.68, 0.032], accent: vermilion, phase: 4.6 },
    ];

    const cardPositions: THREE.Vector3[] = [];
    for (const spec of cardSpecs) {
      const cardGroup = new THREE.Group();
      cardGroup.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      cardGroup.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);

      // Archival ivory/ink paper plate
      const plateGeo = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
      const plateMat = new THREE.MeshStandardMaterial({
        color: cardStock,
        roughness: 0.88,
        metalness: 0.01,
      });
      const plate = new THREE.Mesh(plateGeo, plateMat);
      cardGroup.add(plate);

      // Hairline frame edge
      const edges = new THREE.EdgesGeometry(plateGeo);
      const edgeLine = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: cardEdge, transparent: true, opacity: 0.9 })
      );
      cardGroup.add(edgeLine);

      // Crisp top museum-pigment rule
      const ruleGeo = new THREE.BoxGeometry(spec.size[0] * 0.94, 0.042, 0.01);
      const ruleMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.6 });
      const rule = new THREE.Mesh(ruleGeo, ruleMat);
      rule.position.set(0, spec.size[1] * 0.42, spec.size[2] / 2 + 0.006);
      cardGroup.add(rule);

      // Editorial miniature typographic lines
      const titleBar = new THREE.Mesh(
        new THREE.BoxGeometry(spec.size[0] * 0.56, 0.036, 0.008),
        new THREE.MeshStandardMaterial({ color: isDark ? 0xdad5ca : 0x262933, roughness: 0.7 })
      );
      titleBar.position.set(-spec.size[0] * 0.16, spec.size[1] * 0.14, spec.size[2] / 2 + 0.006);
      cardGroup.add(titleBar);

      const bodyBar1 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.size[0] * 0.76, 0.022, 0.008),
        new THREE.MeshStandardMaterial({ color: cardRule, roughness: 0.8 })
      );
      bodyBar1.position.set(-spec.size[0] * 0.06, -spec.size[1] * 0.06, spec.size[2] / 2 + 0.006);
      cardGroup.add(bodyBar1);

      const bodyBar2 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.size[0] * 0.6, 0.022, 0.008),
        new THREE.MeshStandardMaterial({ color: cardRule, roughness: 0.8 })
      );
      bodyBar2.position.set(-spec.size[0] * 0.14, -spec.size[1] * 0.21, spec.size[2] / 2 + 0.006);
      cardGroup.add(bodyBar2);

      root.add(cardGroup);
      cardPositions.push(cardGroup.position.clone());
      floaters.push({
        obj: cardGroup,
        baseY: spec.pos[1],
        baseRotX: spec.rot[0],
        baseRotY: spec.rot[1],
        speed: 0.56,
        amp: 0.11,
        phase: spec.phase,
      });
    }

    // 3. Delicate pigment mineral nodes + hairline prerequisite threads
    const nodePositions = [
      { pos: new THREE.Vector3(-1.5, 1.56, -0.7), color: ultramarine },
      { pos: new THREE.Vector3(1.54, 1.48, -0.45), color: viridian },
      { pos: new THREE.Vector3(-1.38, -1.62, -0.25), color: ochre },
      { pos: new THREE.Vector3(1.44, -1.56, 0.3), color: vermilion },
    ];
    for (let i = 0; i < nodePositions.length; i++) {
      const n = nodePositions[i];
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 24, 24),
        new THREE.MeshStandardMaterial({
          color: n.color,
          roughness: 0.55,
          metalness: 0.05,
        })
      );
      sphere.position.copy(n.pos);
      root.add(sphere);
      floaters.push({
        obj: sphere,
        baseY: n.pos.y,
        baseRotX: 0,
        baseRotY: 0,
        speed: 0.82,
        amp: 0.09,
        phase: i * 1.4,
      });
    }

    const lineMat = new THREE.LineBasicMaterial({
      color: threadColor,
      transparent: true,
      opacity: isDark ? 0.42 : 0.65,
    });
    for (let i = 0; i < cardPositions.length; i++) {
      const pts = [new THREE.Vector3(0, (i - 1.5) * 0.45, 0), cardPositions[i]];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
      root.add(line);
    }

    // Pointer parallax
    let targetX = 0;
    let targetY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    if (!prefersReduced) {
      container.addEventListener("pointermove", onPointerMove, { passive: true });
      container.addEventListener("pointerleave", onPointerLeave, { passive: true });
    }

    const onResize = () => {
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      const t = clock.getElapsedTime();
      if (!prefersReduced) {
        for (const f of floaters) {
          f.obj.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * f.amp;
          f.obj.rotation.y = f.baseRotY + Math.sin(t * 0.35 + f.phase) * 0.09;
          f.obj.rotation.x = f.baseRotX + Math.cos(t * 0.3 + f.phase) * 0.035;
        }
        root.rotation.y += (targetX * 0.24 - root.rotation.y) * 0.045;
        root.rotation.x += (targetY * 0.12 - root.rotation.x) * 0.045;
      }
      renderer.render(scene, camera);
      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      travertineTex.dispose();
      ceramicBisqueTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [theme]);

  if (webglFailed) {
    return (
      <div
        aria-label="Socrate floating workspace preview"
        className="flex h-[320px] w-full items-center justify-center rounded-md border border-border bg-secondary/40 sm:h-[400px] lg:h-[470px]"
      >
        <svg width="240" height="220" viewBox="0 0 240 220" fill="none" aria-hidden="true">
          <rect x="44" y="144" width="152" height="28" rx="14" className="fill-ultramarine/85" />
          <rect x="68" y="102" width="104" height="26" rx="13" className="fill-viridian/85" />
          <rect x="92" y="64" width="56" height="22" rx="11" className="fill-vermilion/85" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-label="Interactive 3D floating museum ceramic stacked stones and archival lesson cards"
      className="h-[320px] w-full cursor-grab active:cursor-grabbing sm:h-[400px] lg:h-[470px]"
    />
  );
}
