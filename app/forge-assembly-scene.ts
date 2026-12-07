export type AssemblyState = "assembled" | "exploded" | "inspection";

type Controls = {
  getState: () => AssemblyState;
  hasInteracted: () => boolean;
  onReady: (move: (state: AssemblyState) => void) => void;
  onLoss: () => void;
  onSettled: (state: AssemblyState) => void;
};

const poses = { exploded: 0, assembled: 28, inspection: 46 };
const framesPerStrip = 24;
const columns = 6;

export async function mountAssembly(canvas: HTMLCanvasElement, controls: Controls) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The assembly preview needs a canvas.");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const compact = window.matchMedia("(max-width: 600px)").matches;
  const sourceWidth = compact ? 408 : 578;
  const sourceHeight = compact ? 300 : 425;
  const suffix = compact ? "-small.webp" : ".webp";
  let strips: HTMLImageElement[] | undefined;
  async function loadFrames() {
    strips = await Promise.all(["/forge-assembly-motion", "/forge-inspection-motion"].map(async src => {
      const image = new Image();
      image.src = src + suffix;
      await image.decode();
      return image;
    }));
  }
  if (!reduced.matches) await loadFrames();

  let progress = poses[controls.getState()];
  let drawn = -1;
  let request = 0;

  function draw(frame: number) {
    if (frame === drawn || !context || !strips) return;
    const index = frame % framesPerStrip;
    const x = (index % columns) * sourceWidth;
    const y = Math.floor(index / columns) * sourceHeight;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(strips[Math.floor(frame / framesPerStrip)], x, y, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
    canvas.parentElement?.toggleAttribute("data-inspection-approach", frame >= poses.inspection - 2);
    drawn = frame;
  }

  function move(state: AssemblyState) {
    window.cancelAnimationFrame(request);
    const target = poses[state];
    const start = progress;
    const distance = Math.abs(target - start);
    if (!distance || reduced.matches || !strips) {
      progress = target;
      draw(target);
      controls.onSettled(state);
      return;
    }

    const began = performance.now();
    const duration = distance * 21;
    // The frames already ease each part in and out. Reverse from the current
    // frame when the visitor changes their mind during the motion.
    function tick(now: number) {
      const time = Math.max(0, Math.min(1, (now - began) / duration));
      progress = start + (target - start) * time;
      draw(Math.round(progress));
      if (time < 1) request = window.requestAnimationFrame(tick);
      else controls.onSettled(state);
    }
    request = window.requestAnimationFrame(tick);
  }

  const initial = controls.getState();
  draw(progress);
  controls.onReady(move);
  if (strips && !reduced.matches && !controls.hasInteracted()) {
    const began = performance.now();
    const openFor = 410;
    const closeAt = 565;
    const closeFor = 900;
    function reveal(now: number) {
      const elapsed = Math.max(0, now - began);
      // Open from the visible still, pause at the exploded pose, then seat
      // the pieces at the slower pace used for the first assembly.
      const turn = Math.min(1, Math.max(0, 1 - elapsed / openFor, (elapsed - closeAt) / closeFor));
      progress = poses.assembled * turn;
      draw(Math.round(progress));
      if (elapsed < closeAt + closeFor) request = window.requestAnimationFrame(reveal);
      else controls.onSettled(initial);
    }
    request = window.requestAnimationFrame(reveal);
  } else {
    controls.onSettled(initial);
  }

  function preferenceChanged() {
    if (!reduced.matches && !strips) void loadFrames().catch(controls.onLoss);
    else move(controls.getState());
  }
  function lost() { window.cancelAnimationFrame(request); controls.onLoss(); }
  reduced.addEventListener("change", preferenceChanged);
  canvas.addEventListener("contextlost", lost);
  return () => {
    window.cancelAnimationFrame(request);
    reduced.removeEventListener("change", preferenceChanged);
    canvas.removeEventListener("contextlost", lost);
  };
}
