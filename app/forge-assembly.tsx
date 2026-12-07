"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Box, GripVertical, Layers3, ScanLine } from "lucide-react";
import type { AssemblyState } from "./forge-assembly-scene";

const views = [
  { id: "assembled", label: "Assembled", shortLabel: "Part", icon: Box },
  { id: "exploded", label: "Exploded", shortLabel: "Explode", icon: Layers3 },
  { id: "inspection", label: "Inspect bore", shortLabel: "Inspect bore", icon: ScanLine },
] as const;

const posters = {
  assembled: { src: "/forge-stage-assembled.webp", alt: "Sample manifold housing with its copper collar and fasteners" },
  exploded: { src: "/forge-stage-exploded.webp", alt: "Exploded sample manifold housing showing the mounting plate, body, collar and fasteners" },
  inspection: { src: "/forge-stage-inspection.webp", alt: "Top view of the sample manifold housing and its inspection bore" },
};

export default function ForgeAssembly() {
  const stage = useRef<HTMLCanvasElement>(null);
  const inspectControl = useRef<HTMLButtonElement>(null);
  const grabOffset = useRef(0);
  const command = useRef<(state: AssemblyState) => void>(() => {});
  const selected = useRef<AssemblyState>("assembled");
  const touched = useRef(false);
  const [state, setState] = useState<AssemblyState>("assembled");
  const [drawing, setDrawing] = useState(0);
  const [settled, setSettled] = useState<AssemblyState | null>(null);
  const [status, setStatus] = useState<"poster" | "ready" | "fallback">("poster");

  function choose(next: AssemblyState) {
    touched.current = true;
    setDrawing(next === "inspection" ? 48 : 0);
    if (next !== selected.current) setSettled(null);
    selected.current = next;
    setState(next);
    command.current(next);
  }

  useEffect(() => {
    const container = stage.current;
    const frame = container?.parentElement;
    if (!container || !frame) return;
    let disposed = false;
    let destroy = () => {};
    let observer: IntersectionObserver | undefined;

    const load = async () => {
      try {
        const { mountAssembly } = await import("./forge-assembly-scene");
        if (disposed) return;
        destroy = await mountAssembly(container, {
          getState: () => selected.current,
          hasInteracted: () => touched.current,
          onReady: move => {
            if (disposed) return;
            command.current = move;
            setStatus("ready");
          },
          onSettled: view => { if (!disposed) setSettled(view); },
          onLoss: () => {
            command.current = () => {};
            if (!disposed) setStatus("fallback");
          },
        });
        if (disposed) destroy();
      } catch {
        if (!disposed) setStatus("fallback");
      }
    };

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer?.disconnect();
        void load();
      }, { rootMargin: "120px" });
      observer.observe(frame);
    } else {
      void load();
    }
    return () => { disposed = true; observer?.disconnect(); destroy(); };
  }, []);

  const moving = status === "ready" && settled !== state;
  const usesDrawing = state === "inspection" && status !== "ready";
  const inspecting = state === "inspection" && !moving;
  return <div className="shell assembly-layout">
    <div className="assembly-intro">
      <p className="forge-overline">CNC sourcing pilot</p>
      <h1 id="hero-title">Source<br/><em>CNC parts.</em></h1>
      <p className="assembly-summary">Your Forge rep carries the drawing revision and inspection scope from quote to delivery.</p>
      <div className="forge-actions">
        <button type="button" className="marketing-button forge-primary" onClick={() => {
          choose("inspection");
          inspectControl.current?.focus();
        }}>Inspect the sample</button>
      </div>
    </div>
    <figure className="forge-model" data-state={state} data-settled={settled ?? undefined} data-renderer={status} data-drawing={inspecting && drawing > 50}>
    <figcaption className="forge-model-caption">
      <span>MNF-240 <span className="forge-model-rev"><span aria-hidden="true">/ </span>REV B</span></span>
      <div className="forge-model-controls" role="group" aria-label="Assembly view">
        {views.map(({ id, label, shortLabel, icon: Icon }) => <button key={id} ref={id === "inspection" ? inspectControl : undefined} type="button" aria-label={id === "assembled" ? "Part assembled" : label} aria-pressed={state === id} onClick={() => choose(id)}>
          <Icon size={16} aria-hidden="true"/>
          <span className="forge-view-label">{label}</span><span className="forge-view-short">{shortLabel}</span>
        </button>)}
      </div>
    </figcaption>
    <div className="forge-model-stage" aria-busy={moving}>
      <canvas ref={stage} className="forge-model-canvas" width={578} height={425} hidden={!moving} aria-hidden="true"/>
      <picture className="forge-model-poster" hidden={moving}>
        <img src={usesDrawing ? "/forge-mnf-240-drawing.webp" : posters[state].src}
          alt={usesDrawing ? "Sample drawing identifying the 24.50 millimetre bore" : posters[state].alt}
          width={usesDrawing ? 1200 : 1156} height={usesDrawing ? 800 : 850} fetchPriority="high"/>
      </picture>
      {state === "inspection" && !usesDrawing && <img className="forge-register" src="/forge-bore-registration.webp"
        width={1156} height={850} style={{ clipPath: `inset(0 ${100 - drawing}% 0 0)` }}
        alt={inspecting && drawing ? "Drawing registered to the model’s overhead view. Callout at the 24.50 millimetre bore." : ""} />}
      {inspecting && !usesDrawing && <>
        <span className="forge-bore-reticle" aria-hidden="true" />
        <span className="forge-dimension forge-dimension-width">84.50 mm</span>
        <a className="forge-dimension forge-dimension-bore" href="/demo?step=brief" aria-label="Ø24.50 mm bore, open the shop brief">
          Ø24.50 mm <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <span className="forge-seam" style={{ left: drawing + "%" }} aria-hidden="true" />
        <div className="forge-seam-grip" style={{ left: `clamp(22px, ${drawing}%, 100% - 22px)` }} aria-hidden="true"
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            const frame = event.currentTarget.parentElement?.getBoundingClientRect();
            if (!frame?.width) return;
            grabOffset.current = event.clientX - frame.left - frame.width * drawing / 100;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const frame = event.currentTarget.parentElement?.getBoundingClientRect();
            if (!frame?.width) return;
            const position = (event.clientX - frame.left - grabOffset.current) / frame.width;
            setDrawing(Math.max(0, Math.min(100, Math.round(position * 100))));
          }}>
          <GripVertical size={21} />
        </div>
      </>}
    </div>
    <div className="forge-model-readout">
      {inspecting ? <>
        <div><strong>First article inspection</strong><span>Bore and mounting faces</span></div>
        {usesDrawing ? <a href="#how-it-works">Read drawing</a> :
          <label className="forge-overlay-control">
            <span aria-hidden="true">Model</span>
            <input type="range" min={0} max={100} step={1} value={drawing}
              aria-label="Drawing overlay" aria-valuetext={drawing + "% drawing"}
              onChange={event => setDrawing(Number(event.currentTarget.value))} />
            <span aria-hidden="true">Drawing</span>
          </label>}
      </> : <>
        <div><strong>Manifold housing</strong><span>6061-T6 aluminum</span></div>
        <a href="#how-it-works">Read the drawing</a>
      </>}
      {inspecting && usesDrawing && <a href="/demo?step=brief">Read shop brief</a>}
    </div>
    </figure>
  </div>;
}
