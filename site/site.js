// Fills the download buttons with the files of the newest release, and marks
// the visitor's system. With no network answer the buttons keep pointing at
// the releases page, which is where they start.
(async () => {
  // A phone or tablet gets no suggestion: there is no build for it.
  const handheld = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform);
  const system = handheld ? "" : /Mac/.test(navigator.platform) ? "macos"
    : /Win/.test(navigator.platform) ? "windows"
    : /Linux|X11/.test(navigator.platform) ? "linux" : "";
  if (system) {
    document.querySelector(`[data-os="${system}"]`)?.classList.add("mine");
    const main = document.querySelector("[data-main-download]");
    const label = main?.dataset[system];
    if (main && label) main.querySelector("span").textContent = label;
  }

  let release;
  try {
    const answer = await fetch("https://api.github.com/repos/kodamelesi/mdV/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!answer.ok) return;
    release = await answer.json();
  } catch {
    return;
  }

  const version = String(release.tag_name || "").replace(/^v/, "");
  const file = (ending) => (release.assets || []).find((a) => a.name.endsWith(ending))?.browser_download_url;
  const files = {
    windows: file("_x64-setup.exe"),
    portable: file("-portable.zip"),
    macos: file(".dmg"),
    linux: file(".AppImage"),
    deb: file(".deb"),
  };
  for (const link of document.querySelectorAll("[data-file]")) {
    const url = files[link.dataset.file];
    if (url) link.href = url;
  }
  const main = document.querySelector("[data-main-download]");
  if (main && system && files[system]) main.href = files[system];
  if (version) for (const place of document.querySelectorAll("[data-version]")) {
    place.textContent = place.dataset.version.replace("{v}", version);
  }
})();
