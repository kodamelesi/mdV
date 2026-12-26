// Makes the screenshots of the READMEs and the web page (.github/assets).
//
//   pnpm dev                                            (in another terminal)
//   pnpm playwright test -c scripts/readme-shots.config.ts
//
// Run it after a change to how the app looks, then look at the pictures
// before committing them. It needs Microsoft Edge, and the dev server, which
// it does not start itself.
import base from "../playwright.config";

export default {
  ...base,
  testDir: ".",
  testMatch: "readme-shots.spec.ts",
  webServer: undefined,
  use: { ...base.use, baseURL: "http://localhost:1420" },
  // 1160 x 720 at 1.5: pictures of 1740 x 1080, the size the web page is laid out for.
  projects: [{ name: "edge", use: { channel: "msedge", viewport: { width: 1160, height: 720 }, deviceScaleFactor: 1.5 } }],
};
