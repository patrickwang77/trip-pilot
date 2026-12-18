import type { Metadata, Viewport } from "next";
import { Noto_Sans_TC } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const notoSansTc = Noto_Sans_TC({
  variable: "--font-noto-sans-tc",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TripPilot AI · 隨身旅遊幫手與領隊",
  description:
    "把行程或目的地交給 AI 消化整理，旅途中自動追蹤天氣穿搭、消去行程、美食伴手禮、航班動態與回程退稅提醒。",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TripPilot AI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#D95D39",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" className={`${notoSansTc.variable} antialiased`}>
      <body className="min-h-dvh bg-[#FAF8F4] text-[#1B263B]">
        <AuthProvider>
          <PwaRegister />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
