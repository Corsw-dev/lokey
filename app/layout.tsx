import type { Metadata, Viewport } from "next";
import { Anton, Inter } from "next/font/google";
import { ServiceWorker } from "@/components/ServiceWorker";
import { THEME } from "@/lib/theme";
import "./globals.css";

// Anton is the display face (always set uppercase), Inter is everything else.
// `display: swap` shows text at once in the fallback and swaps when the font
// arrives. Both land on the <html> element as CSS variables that
// `app/globals.css` reads (--font-anton, --font-inter).
const anton = Anton({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-anton" });
const inter = Inter({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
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

/** Paints the browser and OS chrome the colour of the page, so an installed
 *  window has no seam above it. One theme, dark only. */
export const viewport: Viewport = {
  themeColor: THEME.ink,
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${anton.variable} ${inter.variable} antialiased`}>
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
