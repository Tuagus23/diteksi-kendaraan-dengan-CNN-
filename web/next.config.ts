import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      ...["/models/:file*", "/runtime/:file*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, must-revalidate" }],
      })),
      {
        source: "/",
        headers: [
          {
            key: "Link",
            value: '</index.md>; rel="alternate"; type="text/markdown"',
          },
        ],
      },
    ];
  },
};
export default config;
