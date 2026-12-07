"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";

type Pose = { angle: number; pitch: number; zoom: number };
const initialPose: Pose = { angle: .59, pitch: .58, zoom: 1 };
const limit = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export default function PartView() {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [exploring, setExploring] = useState(false);
  const pose = useRef(initialPose);
  const renderPose = useRef<(pose: Pose) => void>(() => {});
  const drag = useRef<{ x: number; y: number; pose: Pose } | null>(null);
  const [zoom, setZoom] = useState(initialPose.zoom);

  function update(next: Pose) {
    pose.current = next;
    renderPose.current(next);
    setExploring(true);
    setZoom(next.zoom);
  }
  function changeZoom(delta: number) {
    update({ ...pose.current, zoom: limit(Math.round((pose.current.zoom + delta) * 100) / 100, 0.75, 1.6) });
  }

  useEffect(() => {
    let canceled = false;
    let cleanup = () => {};
    async function initialize() {
      const [T, { RoomEnvironment }, { disposeHousing, loadHousing }] = await Promise.all([
        import("three"), import("three/addons/environments/RoomEnvironment.js"), import("./forge-housing"),
      ]);
      const mesh = await loadHousing();
      const container = host.current;
      if (!container || canceled) { disposeHousing(mesh); return; }

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
      if (!context) {
        disposeHousing(mesh);
        setStatus("fallback");
        return;
      }
      const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = .89;
      renderer.domElement.setAttribute("aria-hidden", "true");
      container.appendChild(renderer.domElement);
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 60);
      const pmrem = new T.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      const environment = pmrem.fromScene(room, .04);
      room.dispose();
      pmrem.dispose();
      scene.environment = environment.texture;
      scene.environmentIntensity = .83;

      const light = new T.DirectionalLight(0xffe7d6, 2.1);
      light.position.set(-2.5, -3.5, 6);
      const fill = new T.DirectionalLight(0xd2e3ff, 2.25);
      fill.position.set(1, 5, 4);
      scene.add(light, fill, new T.HemisphereLight(0xffffff, 0x797169, 1.4), mesh);

      function draw(next: Pose) {
        if (!container) return;
        const width = container.clientWidth, height = container.clientHeight;
        if (!width || !height) return;
        const ratio = width / height;
        const halfWidth = 2.48 * Math.max(1, ratio / (1156 / 850));
        camera.left = -halfWidth;
        camera.right = halfWidth;
        camera.top = halfWidth / ratio;
        camera.bottom = -halfWidth / ratio;
        camera.zoom = next.zoom;
        camera.updateProjectionMatrix();
        const radius = 8;
        camera.position.set(radius * Math.cos(next.pitch) * Math.sin(next.angle), -radius * Math.cos(next.pitch) * Math.cos(next.angle), radius * Math.sin(next.pitch));
        camera.up.set(0, 0, 1);
        camera.lookAt(0, 0, .18);
        renderer.setSize(width, height, false);
        renderer.render(scene, camera);
      }

      renderPose.current = draw;
      const observer = new ResizeObserver(() => draw(pose.current));
      observer.observe(container);
      draw(pose.current);
      setStatus("ready");
      const contextLost = () => setStatus("fallback");
      renderer.domElement.addEventListener("webglcontextlost", contextLost);
      cleanup = () => {
        observer.disconnect();
        renderer.domElement.removeEventListener("webglcontextlost", contextLost);
        disposeHousing(mesh);
        environment.dispose();
        renderer.dispose();
        renderer.domElement.remove();
        renderPose.current = () => {};
      };
    }
    const container = host.current;
    const start = () => void initialize().catch(() => { if (!canceled) setStatus("fallback"); });
    if (!container || typeof IntersectionObserver === "undefined") {
      start();
      return () => { canceled = true; cleanup(); };
    }
    const visibility = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        visibility.disconnect();
        start();
      }
    }, { rootMargin: "180px" });
    visibility.observe(container);
    return () => { canceled = true; visibility.disconnect(); cleanup(); };
  }, []);

  return <div className="part-scene">
    <div className="scene-tag"><b /> MNF-240 <span>·</span> REV B</div>
    <div ref={host} className="scene-canvas" role="group" data-exploring={status === "ready" && exploring} aria-hidden={status !== "ready"}
      aria-label="Sample CAD model. Use arrow keys to rotate." tabIndex={status === "ready" ? 0 : -1}
      onKeyDown={event => {
        const next = { ...pose.current };
        if (event.key === "ArrowLeft") next.angle -= .15;
        else if (event.key === "ArrowRight") next.angle += .15;
        else if (event.key === "ArrowUp") next.pitch = limit(next.pitch + .1, .24, 1.48);
        else if (event.key === "ArrowDown") next.pitch = limit(next.pitch - .1, .24, 1.48);
        else return;
        event.preventDefault();
        update(next);
      }}
      onPointerDown={event => {
        if (status !== "ready") return;
        drag.current = { x: event.clientX, y: event.clientY, pose: { ...pose.current } };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start) return;
        update({ ...start.pose, angle: start.pose.angle + (event.clientX - start.x) * .012, pitch: limit(start.pose.pitch + (event.clientY - start.y) * .009, .24, 1.48) });
      }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
    {(status !== "ready" || !exploring) && <img className="scene-fallback" src="/forge-stage-assembled.webp" width={1156} height={850} loading="lazy" alt="Illustrative housing with four mounting fasteners and an orange collar" />}
    <div className="scene-foot">
      <span>{status === "ready" ? "Drag to rotate" : "Sample part rendering"}</span>
      {status === "ready" && <div className="scene-controls">
        <button type="button" aria-label="Rotate sample model" onClick={() => update({ ...pose.current, angle: pose.current.angle + Math.PI / 4 })}><RotateCcw size={15} /></button>
        <button type="button" aria-label="Zoom out" disabled={zoom <= .75} onClick={() => changeZoom(-.15)}><Minus size={15} /></button>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 1.6} onClick={() => changeZoom(.15)}><Plus size={15} /></button>
      </div>}
    </div>
  </div>;
}
