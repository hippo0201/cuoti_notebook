import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: [
    "node:sqlite",
    "@alicloud/ocr-api20210707",
    "@alicloud/openapi-core",
    "@darabonba/typescript",
  ],
};

export default nextConfig;
