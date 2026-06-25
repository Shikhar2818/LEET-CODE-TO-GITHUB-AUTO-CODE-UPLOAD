import type { ManifestV3Export } from "@crxjs/vite-plugin";

const API_URL = process.env.VITE_API_URL ?? "http://localhost:8000/api/v1";
const FRONTEND_URL = process.env.VITE_FRONTEND_URL ?? "http://localhost:5173";

export default {
  manifest_version: 3,
  name: "LeetSync",
  version: "1.0.0",
  description: "Synchronize accepted LeetCode submissions to GitHub",
  permissions: ["storage", "notifications", "alarms"],
  host_permissions: [
    "https://leetcode.com/*",
    `${API_URL.replace("/api/v1", "")}/*`,
    `${FRONTEND_URL}/*`,
  ],
  background: {
    service_worker: "src/background/index.ts",
    type: "module",
  },
  content_scripts: [
    {
      matches: ["https://leetcode.com/*"],
      js: ["src/content/index.ts"],
      run_at: "document_idle",
    },
    {
      matches: [`${FRONTEND_URL}/*`],
      js: ["src/content/auth-bridge.ts"],
      run_at: "document_idle",
    },
  ],
  action: {
    default_popup: "src/popup/index.html",
    default_title: "LeetSync",
  },
  externally_connectable: {
    matches: [`${FRONTEND_URL}/*`],
  },
  icons: {
    "16": "public/icons/icon16.png",
    "48": "public/icons/icon48.png",
    "128": "public/icons/icon128.png",
  },
} satisfies ManifestV3Export;
