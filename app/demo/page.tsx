import type { Metadata } from "next";
import ForgeDemo from "../forge-demo";
import { SiteFooter, SiteNavigation } from "../site-brand";

export const metadata: Metadata = { title: "Interactive demo | Forge" };

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ step?: string | string[] }> }) {
  const { step } = await searchParams;
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <SiteNavigation demo />
    <main id="main" className="demo-page">
      <ForgeDemo initialStep={step === "brief" ? "brief" : "part"} />
    </main>
    <SiteFooter />
  </>;
}
