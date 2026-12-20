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

// The screenshots open over the page and not in place of it: Escape, a click
// outside the picture or the cross closes, the arrow keys and the side
// buttons go to the next one. Without this script the links still work.
(() => {
  const links = [...document.querySelectorAll(".gallery a.shot")];
  if (!links.length || typeof HTMLDialogElement === "undefined") return;

  const box = document.createElement("dialog");
  box.className = "viewer";
  box.innerHTML = '<button class="close" aria-label="×">×</button><button class="prev" aria-label="‹">‹</button><figure><img alt=""><figcaption></figcaption></figure><button class="next" aria-label="›">›</button>';
  document.body.append(box);
  const picture = box.querySelector("img");
  const caption = box.querySelector("figcaption");
  let current = 0;

  function show(index) {
    current = (index + links.length) % links.length;
    const link = links[current];
    picture.src = link.href;
    picture.alt = link.querySelector("img").alt;
    caption.textContent = link.parentElement.querySelector("figcaption").textContent;
  }
  links.forEach((link, index) => link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    event.preventDefault();
    show(index);
    box.showModal();
  }));
  box.querySelector(".close").addEventListener("click", () => box.close());
  box.querySelector(".prev").addEventListener("click", () => show(current - 1));
  box.querySelector(".next").addEventListener("click", () => show(current + 1));
  // A click on the dark surround lands on the dialog itself.
  box.addEventListener("click", (event) => { if (event.target === box) box.close(); });
  box.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
})();
