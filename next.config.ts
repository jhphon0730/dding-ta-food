import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 같은 LAN의 다른 PC에서 개발 서버 접속 허용. shortcut: 이 PC IP 고정값, IP가 바뀌면 수정
  allowedDevOrigins: ["192.168.100.136"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
