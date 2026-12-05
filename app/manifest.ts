import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Study Log",
    short_name: "Study Log",
    description: "Log what you study, together.",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f5f3",
    theme_color: "#f2f5f3",
    icons: [
      { src: "/icon-192", sizes: "192x192", type: "image/png" },
      { src: "/icon-512", sizes: "512x512", type: "image/png" },
      { src: "/icon-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}