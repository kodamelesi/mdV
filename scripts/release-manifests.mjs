// Writes what points at a release's files: latest.json for the in-app updater,
// the winget manifests and the Homebrew cask.
//
//     node scripts/release-manifests.mjs <folder with the release files> <version> <output folder>
//
// The release workflow runs it on the files it just built. By hand, download a
// release's files first:
//
//     gh release download v0.11.0 --dir files
//     node scripts/release-manifests.mjs files 0.11.0 manifests
//
// A platform whose files are not in the folder is left out.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [folder, version, out] = process.argv.slice(2);
if (!folder || !/^\d+\.\d+\.\d+$/.test(version ?? "") || !out) {
  console.error("usage: node scripts/release-manifests.mjs <folder> <version> <output folder>");
  process.exit(1);
}

const REPO = process.env.GITHUB_REPOSITORY || "kodamelesi/mdV";
const SITE = `https://github.com/${REPO}`;
const url = (name) => `${SITE}/releases/download/v${version}/${name}`;
const has = (name) => existsSync(join(folder, name));
const sha256 = (name) => createHash("sha256").update(readFileSync(join(folder, name))).digest("hex");
const write = (path, text) => {
  mkdirSync(join(out, path, ".."), { recursive: true });
  writeFileSync(join(out, path), text);
  console.log("wrote", join(out, path));
};

const setup = `MDViewer_${version}_x64-setup.exe`;
const macApp = `MDViewer_${version}_macos-universal.app.tar.gz`;
const dmg = `MDViewer_${version}_macos-universal.dmg`;
const appImage = `MDViewer_${version}_amd64.AppImage`;
const deb = `MDViewer_${version}_amd64.deb`;

// ── latest.json ────────────────────────────────────────────────────────────
const platforms = {};
const signed = (name) => ({ signature: readFileSync(join(folder, name + ".sig"), "utf8").trim(), url: url(name) });
if (has(setup + ".sig")) platforms["windows-x86_64"] = signed(setup);
if (has(macApp + ".sig")) platforms["darwin-aarch64"] = platforms["darwin-x86_64"] = signed(macApp);
// On Linux the updater asks for the kind of package the app was installed
// from first, and takes "linux-x86_64" when that is not listed. An install
// from the .deb must be given a .deb: an AppImage is refused there
// ("invalid updater binary format").
if (has(appImage + ".sig")) platforms["linux-x86_64"] = platforms["linux-x86_64-appimage"] = signed(appImage);
if (has(deb + ".sig")) platforms["linux-x86_64-deb"] = signed(deb);
if (!platforms["windows-x86_64"] || !platforms["darwin-aarch64"]) {
  console.error("The Windows and macOS updater files must both be there: a latest.json without one would stop that platform's updates.");
  process.exit(1);
}
write("latest.json", JSON.stringify({ version, notes: `MDViewer ${version}`, pub_date: new Date().toISOString().replace(/\.\d+Z$/, "Z"), platforms }, null, 2) + "\n");

// ── winget ─────────────────────────────────────────────────────────────────
// Three files, as microsoft/winget-pkgs wants them under
// manifests/k/kodamelesi/MDViewer/<version>/.
const ID = "kodamelesi.MDViewer";
const SCHEMA = "1.28.0";
const head = (kind) =>
  `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${kind}.${SCHEMA}.schema.json\n\nPackageIdentifier: ${ID}\nPackageVersion: ${version}\n`;
write(`winget/${ID}.yaml`, head("version") + `DefaultLocale: en-US\nManifestType: version\nManifestVersion: ${SCHEMA}\n`);
write(
  `winget/${ID}.installer.yaml`,
  head("installer") +
    `InstallerType: nullsoft
Scope: user
InstallModes:
- interactive
- silent
UpgradeBehavior: install
FileExtensions:
- md
- markdown
- mdown
- mkd
Installers:
- Architecture: x64
  InstallerUrl: ${url(setup)}
  InstallerSha256: ${sha256(setup).toUpperCase()}
ManifestType: installer
ManifestVersion: ${SCHEMA}
`
);
write(
  `winget/${ID}.locale.en-US.yaml`,
  head("defaultLocale") +
    `PackageLocale: en-US
Publisher: kodamelesi
PublisherUrl: https://github.com/kodamelesi
PublisherSupportUrl: ${SITE}/issues
PackageName: MDViewer
PackageUrl: ${SITE}
License: MIT
LicenseUrl: ${SITE}/blob/main/LICENSE
ShortDescription: A Markdown viewer and editor for notes kept in plain files.
Description: Reads and edits Markdown with a file tree, tabs, split view, wiki links, a document graph, search in the folder, Mermaid diagrams and math. Small, fast and offline.
Tags:
- markdown
- editor
- viewer
- notes
ReleaseNotesUrl: ${SITE}/releases/tag/v${version}
ManifestType: defaultLocale
ManifestVersion: ${SCHEMA}
`
);

// ── Homebrew ───────────────────────────────────────────────────────────────
// For a tap of our own: Casks/mdviewer.rb in kodamelesi/homebrew-tap.
if (has(dmg)) {
  write(
    "homebrew/mdviewer.rb",
    `cask "mdviewer" do
  version "${version}"
  sha256 "${sha256(dmg)}"

  url "${SITE}/releases/download/v#{version}/MDViewer_#{version}_macos-universal.dmg"
  name "MDViewer"
  desc "Markdown viewer and editor for notes kept in plain files"
  homepage "${SITE}"

  livecheck do
    url :url
    strategy :github_latest
  end

  auto_updates true
  depends_on macos: ">= :catalina"

  app "MDViewer.app"

  # The app is not signed with an Apple Developer ID. Without this macOS
  # refuses to open it until it is allowed in System Settings.
  postflight do
    system_command "/usr/bin/xattr", args: ["-cr", "#{appdir}/MDViewer.app"], sudo: false
  end

  zap trash: [
    "~/Library/Application Support/local.mdviewer.desktop",
    "~/Library/Caches/local.mdviewer.desktop",
    "~/Library/WebKit/local.mdviewer.desktop",
  ]
end
`
  );
}
