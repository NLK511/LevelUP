import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LevelUP",
    short_name: "LevelUP",
    description: "Career growth tracking app for employees, managers, and admins.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f7fc",
    theme_color: "#0E1F53",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
