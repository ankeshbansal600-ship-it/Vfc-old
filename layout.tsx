import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SessionBridge } from "@/components/SessionBridge";
import "./globals.css";

export const metadata: Metadata = {
  title: "VFC – Vivek Food Centre | Fresh Food. Easy Ordering. Happy Moments.",
  description:
    "Order hot Poha, Eggs, Breakfast, Crispy Snacks, Kulhad Masala Chai & Refreshing Drinks online from VFC – Vivek Food Centre with live order tracking.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#ea580c",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100 antialiased selection:bg-orange-500 selection:text-white transition-colors duration-200">
        <SessionBridge />
        {children}
      </body>
    </html>
  );
}
