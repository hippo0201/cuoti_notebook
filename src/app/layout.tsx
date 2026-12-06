import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "错题收集器",
  description: "拍错题、智能切题、选/加/减错题、学科归档与复盘看题",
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
