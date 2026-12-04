import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FX Stock Chart",
  description: "환율을 함께 보는 해외주식 원화 수익률 차트",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
