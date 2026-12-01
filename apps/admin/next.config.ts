import type { NextConfig } from "next";
const nextConfig: NextConfig = { reactStrictMode: true, poweredByHeader: false, distDir: process.env.NEXT_DIST_DIR ?? ".next", async headers(){return [{source:"/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"}]},{source:"/((?!_next/static/|_next/image/).*)",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0, must-revalidate"}]}]} };
export default nextConfig;
