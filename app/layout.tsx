import type { Metadata } from "next";
import "./globals.css";
import "./marketing.css";
import "./demo.css";
import "./workspace.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://forge-sourcing-pilot.lhamil55.chatgpt.site"),
  title: "Forge | CNC sourcing pilot",
  description: "Source CNC-machined parts, compare supplier quotes, and follow production and delivery in Forge.",
  icons: { icon: "/forge-mark.svg" },
  openGraph: {
    title: "Forge | CNC sourcing pilot",
    description: "Follow a sample part from drawing and shop review through inspection and delivery.",
    images: [{ url: "/forge-social.jpg", width: 1200, height: 630, alt: "Forge and an exploded rendering of a sample CNC housing" }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
