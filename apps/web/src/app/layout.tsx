import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Toaster } from "sonner";
import { Suspense } from "react";
import { OAuthNotifier } from "@/components/OAuthNotifier";
import { ApiProvider } from "@/context/ApiContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PhysicsLab",
  description: "物理学実験を簡単にできます",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "PhysicsLab",
    description: "物理学実験を簡単にできます",
    url: "https://lab.takadev.jp/",
    siteName: "lab.takadev.jp",
    type: "website",
  }
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ApiProvider>
          {children}
          <Toaster richColors position="bottom-left" />
          <Suspense fallback={null}>
            <OAuthNotifier/>
          </Suspense>
        </ApiProvider>
      </body>
      {process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID && (
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID} />
      )}
    </html>
  );
}
