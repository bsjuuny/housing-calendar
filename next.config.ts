import type { NextConfig } from "next";

const isProductionBuild = process.env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  /* static export for Cafe24 */
  output: 'export',
  ...(isProductionBuild ? { basePath: '/housingcalendar' } : {}),
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
