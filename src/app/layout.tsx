import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "何侑沅的发射中心",
  description: "何侑沅的 App 作品基地：每造好一个 App，就发射一颗卫星。",
  icons: {
    icon: "/launch-center/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
