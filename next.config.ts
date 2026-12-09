import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "unpdf",
    "tesseract.js",
    "word-extractor",
    "mammoth",
    "xlsx",
    "jszip",
  ],
};

export default nextConfig;
