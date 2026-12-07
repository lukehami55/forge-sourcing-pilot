import { Download } from "lucide-react";
import ForgeAssembly from "./forge-assembly";
import ForgeDemo from "./forge-demo";
import { StartQuote } from "./part-files";
import { SiteFooter, SiteNavigation } from "./site-brand";

const capabilities = [
  { name: "CNC machining", detail: "Milling and turning for prototypes, validation runs, and repeat orders.", available: true },
  { name: "Additive manufacturing", detail: "3D printing for early fit checks, complex geometries, and short runs." },
  { name: "Casting and molding", detail: "Sand and die casting, permanent molds, injection molding, and urethane casting." },
  { name: "Fabrication and assembly", detail: "Sheet metal, stamping, welding, composites, fasteners, and mechanical assemblies." },
  { name: "Finishing and inspection", detail: "Surface finishing, dimensional inspection, and quality documentation." },
];

export default function Home() {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <SiteNavigation />
    <main id="main" className="forge-home">
      <section className="assembly-hero" aria-labelledby="hero-title">
        <ForgeAssembly />
      </section>

      <section className="forge-section shell forge-drawing" id="how-it-works" aria-labelledby="drawing-title">
        <header className="forge-drawing-copy">
          <div>
            <p className="forge-overline">MNF-240 / Rev B</p>
            <h2 id="drawing-title">The bore sets the scope.</h2>
          </div>
          <p className="forge-section-summary">The shop checks the bore and mounting faces on the first machined part. Your Forge rep asks each supplier to quote that same inspection scope.</p>
        </header>
        <figure className="forge-print">
          <div className="forge-print-sheet">
            <img src="/forge-mnf-240-drawing.webp" width={1200} height={800} loading="lazy" decoding="async" alt="Top view of the sample manifold assembly. A callout identifies the 24.50 millimetre bore for first article inspection."/>
            <a className="forge-print-target" href="/demo?step=brief" aria-label="Open the shop brief for the Ø24.50 mm bore"><span aria-hidden="true"/></a>
          </div>
          <figcaption className="forge-print-caption">
            <dl className="forge-dimension-list">
              <div><dt>Bore diameter</dt><dd>Ø24.50 mm</dd></div>
              <div><dt>Base width</dt><dd>84.50 mm</dd></div>
            </dl>
            <div className="forge-drawing-links">
              <a className="forge-download" href="/forge-mnf-240-rev-b.pdf" download><Download size={17} aria-hidden="true"/> Drawing <span>PDF</span></a>
              <a className="marketing-button forge-primary" href="/demo?step=brief">See the shop brief</a>
            </div>
          </figcaption>
        </figure>
      </section>

      <ForgeDemo embedded />

      <section className="forge-capability-band" id="capabilities" aria-labelledby="capabilities-title">
        <div className="shell forge-section forge-capability-grid">
          <figure className="forge-shop-photo">
            <img src="/forge-machined-detail.webp" width={1420} height={1050} loading="lazy" decoding="async" alt="Close-up rendering of the sample housing’s machined aluminum face and copper collar"/>
          </figure>
          <div>
            <p className="forge-overline">Capabilities</p>
            <h2 id="capabilities-title">CNC machining first.</h2>
            <p className="forge-section-summary">The pilot starts with CNC milling and turning. Other processes are planned for the partner network.</p>
            <div className="forge-process-list">
              {capabilities.map(({ name, detail, available }) => <details name="forge-capabilities" key={name} open={available}>
                <summary><span>{name}</span>{available && <small>In the pilot</small>}<span className="forge-disclosure-icon" aria-hidden="true"/></summary>
                <p>{detail}</p>
              </details>)}
            </div>
          </div>
        </div>
      </section>

      <section id="start" className="forge-start" aria-labelledby="start-title">
        <div className="shell forge-section forge-start-grid">
          <div>
            <p className="forge-overline">Quote intake</p>
            <h2 id="start-title">Start a sample RFQ.</h2>
            <p className="forge-section-summary">Choose a sample STEP file or use the manifold. Forge records the file names and sizes. File contents stay on your device.</p>
          </div>
          <StartQuote />
        </div>
      </section>
    </main>
    <SiteFooter />
  </>;
}
