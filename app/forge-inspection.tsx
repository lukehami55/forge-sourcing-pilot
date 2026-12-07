export function ForgeInspection({ description }: { description: string }) {
  return <div className="forge-inspection-plate">
    <img src="/forge-mnf-240-bore.webp" width={290} height={278} alt="" />
    <div><strong>Ø24.50 mm bore and mounting faces</strong><p>{description}</p></div>
    <a href="/forge-mnf-240-rev-b.pdf" download>Drawing PDF</a>
  </div>;
}
