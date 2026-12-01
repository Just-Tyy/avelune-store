
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,

  partialPrefetching: false,

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/eyqtogjw/image/upload/**",
      },
    ],
  },
};

export default nextConfig;
