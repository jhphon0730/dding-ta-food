import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "띵타이쿤 요리 계산기",
  description: "띵타이쿤 온라인 황금 요리 추천 계산기",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body className="flex min-h-full flex-col font-sans text-sm">{children}</body>
    </html>
  );
}
