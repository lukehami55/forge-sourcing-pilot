export function ForgeBrand() {
  return <a className="forge-brand" href="/" aria-label="Forge home">
    <img src="/forge-mark.svg" alt="" width={40} height={40} />
    <span>FORGE</span>
  </a>;
}

export function SiteNavigation({ demo = false }: { demo?: boolean }) {
  return <header className="marketing-header">
    <div className="shell marketing-nav">
      <ForgeBrand />
      <nav aria-label="Main navigation">
        <a href="/#how-it-works">Drawing</a>
        <a href="/#capabilities">Capabilities</a>
        <a href="/workspace">Workspace</a>
        <a href="/demo" aria-current={demo ? "page" : undefined}>Quote demo</a>
      </nav>
      <a href="/workspace?view=new&sample=1" className="marketing-button nav-workspace">Start sample RFQ</a>
    </div>
  </header>;
}

export function SiteFooter() {
  return <footer className="marketing-footer">
    <div className="shell marketing-footer-inner">
      <ForgeBrand />
      <nav aria-label="Footer navigation">
        <a href="/#how-it-works">Drawing</a>
        <a href="/#capabilities">Capabilities</a>
        <a href="/demo">Quote demo</a>
        <a href="/workspace">Workspace</a>
      </nav>
      <p>Manufacturing sourcing pilot</p>
    </div>
  </footer>;
}
