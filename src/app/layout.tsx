import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import { Montserrat } from "next/font/google";
import "./globals.css";
import { PromoCodeCapture } from "@/components/promo-code-capture";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.scalemakerhr.com"),
  title: {
    default: "Scalemaker HR | HR consulting and HR technology for growing businesses",
    template: "%s | Scalemaker HR",
  },
  description:
    "Strategic HR leadership, practical implementation, and Scalemaker HRis technology for growing businesses. Take the Complimentary HR Assessment to see where to focus next.",
  openGraph: {
    siteName: "Scalemaker HR",
    type: "website",
    locale: "en_US",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${montserrat.variable} min-h-screen antialiased`}>
        <PromoCodeCapture />
        <div className="flex min-h-screen flex-col">
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </div>
        <Analytics />
      </body>
    </html>
  );
}
