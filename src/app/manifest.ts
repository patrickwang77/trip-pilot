import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TripPilot AI · 隨身旅遊幫手與領隊",
    short_name: "TripPilot AI",
    description:
      "AI 行程消化、行前與回程打勾清單、即時天氣穿搭、美食伴手禮與旅伴同步隨身領隊 PWA。",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F4",
    theme_color: "#D95D39",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
