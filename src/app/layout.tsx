import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FX Stock Chart",
  description: "환율을 함께 보는 해외주식 원화 수익률 차트",
};

// 모바일 주소창을 바탕색과 잇는다. CSS 변수를 쓸 수 없어 값이 두 곳에 있다:
// globals.css --background와 같게 유지한다 (design 질문 5).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0e131b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
