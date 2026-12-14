import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Archivo } from "next/font/google";
import { ServiceWorker } from "@/components/ServiceWorker";
import { DAY, NIGHT, THEME_KEY } from "@/lib/theme";
import "./globals.css";

/** The broadcast voice: Archivo italic, with its width axis so the big calls can
 *  run condensed (`wdth` 66 in globals.css). Used only for page heroes, section
 *  titles and the "Now playing" tag. Everything people read stays in Geist. */
const archivo = Archivo({
  subsets: ["latin"],
  style: "italic",
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

const title = "Lokey · Slow R&B, sessions & sets";
const description =
  "A listening room for slow R&B — DJ sessions, radio sets, and late-night singles. Plus Forecast, where you pick the weather and watch it. No login, no algorithm, nothing to sign up for. A sample build by Scene.";

export const metadata: Metadata = {
  title,
  description,
  applicationName: "Lokey",
  openGraph: { title, description, type: "website", siteName: "Lokey" },
  twitter: { card: "summary_large_image", title, description },
  appleWebApp: { capable: true, title: "Lokey" },
};

/** Paints the browser and OS chrome to match the page, so an installed window
 *  has no seam above the canvas. The inline script below keeps this in step
 *  when the theme is chosen by hand rather than by the system. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: DAY.canvas },
    { media: "(prefers-color-scheme: dark)", color: NIGHT.canvas },
  ],
  colorScheme: "dark light",
};

/** Runs before first paint, so there is no flash of the wrong lighting. Night is
 *  the default: the page ships as `<html class="dark">`, and this removes the
 *  class only when the saved choice is Day, or there is none and the system
 *  asks for light. It also follows the system live while the choice is System,
 *  and re-runs when the footer control fires `lokey-theme`. */
const themeScript = `(function(){var d=document.documentElement,mq=matchMedia("(prefers-color-scheme: light)");function a(){var s;try{s=localStorage.getItem("${THEME_KEY}")}catch(e){}var n=s==="dark"||(s!=="light"&&!mq.matches);d.classList.toggle("dark",n);var c=n?"${NIGHT.canvas}":"${DAY.canvas}";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c)})}a();mq.addEventListener("change",a);addEventListener("lokey-theme",a);addEventListener("DOMContentLoaded",a)})()`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the script above edits this element's class
    // before React sees it.
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${GeistSans.variable} ${GeistMono.variable} ${archivo.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
