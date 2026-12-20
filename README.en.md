<div align="center">

<img src="src/lib/assets/mark.svg" width="88" alt="">

# MDViewer

A Markdown viewer and editor for Windows and macOS.

[![Release](https://img.shields.io/github/v/release/kodamelesi/mdV?style=flat-square)](https://github.com/kodamelesi/mdV/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kodamelesi/mdV/total?style=flat-square)](https://github.com/kodamelesi/mdV/releases)
[![License](https://img.shields.io/github/license/kodamelesi/mdV?style=flat-square)](LICENSE)
![Windows](https://img.shields.io/badge/Windows-x64-blue?style=flat-square)
![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-lightgrey?style=flat-square&logo=apple)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri)](https://tauri.app)

**English** · [Türkçe](README.md)

**[Download the latest version](https://github.com/kodamelesi/mdV/releases/latest)**

<img src=".github/assets/en/reader.png" width="860" alt="Reading view with the file tree and outline panels">

</div>

Based on the source code of [MDHero 0.2.12](https://github.com/vaibhav-kakde-in/mdhero/commit/40c1f19). Copyright © 2026 Vaibhav Kakde. Released under the [MIT license](LICENSE).

## Screenshots

<table>
<tr>
<td width="50%"><img src=".github/assets/en/workspace.png" alt="Workspace"></td>
<td width="50%"><img src=".github/assets/en/split-dark.png" alt="Split view in the dark theme"></td>
</tr>
<tr>
<td align="center"><em>Workspace</em></td>
<td align="center"><em>Split view in the dark theme</em></td>
</tr>
<tr>
<td><img src=".github/assets/en/menu.png" alt="Main menu"></td>
<td><img src=".github/assets/en/settings-language.png" alt="Settings"></td>
</tr>
<tr>
<td align="center"><em>Main menu</em></td>
<td align="center"><em>Settings</em></td>
</tr>
</table>

## Download

The latest version is on the [Releases](https://github.com/kodamelesi/mdV/releases/latest) page.

- `MDViewer_<version>_x64-setup.exe` installs the app and associates `.md`, `.markdown`, `.mdown` and `.mkd` files with MDViewer.
- `MDViewer-portable.zip` needs no installation; run the `MDViewer.exe` inside it.
- `MDViewer_<version>_macos-universal.dmg` is for macOS (Apple Silicon and Intel). Open it and drag MDViewer to the Applications folder.

On Windows, WebView2 Runtime is required. The installers carry no Windows code signature, so SmartScreen may show a warning the first time you run them.

### First launch on macOS

The macOS version is built on GitHub and is not signed with an Apple Developer ID, so macOS refuses to open a downloaded copy the first time (it says the app is "damaged" or from an unidentified developer). After moving the app to Applications, run this once in Terminal:

```sh
xattr -cr /Applications/MDViewer.app
```

Or try to open it and choose **Open Anyway** under System Settings → Privacy & Security. On macOS the menu is in the menu bar at the top of the screen.

## Usage

Drag and drop local files, open them with Ctrl+O, or pass a file as the first command-line argument. Ctrl+E switches to editing and Ctrl+S saves. In Split view the live preview can sit on the right or the left. To make a PDF, choose Microsoft Print to PDF in the print dialog.

Code blocks are highlighted, math is rendered with KaTeX and diagrams with Mermaid. Collapsible sections written with `<details>` / `<summary>` and task lists are supported; `- [>]` marks a task under way. Documents with `marp: true` in their front matter can open as a presentation.

On macOS, shortcuts use ⌘ (Cmd) where this page says Ctrl. F1 or **Help → Keyboard Shortcuts** lists every shortcut in the app; each can be changed there.

The interface is available in English, Turkish, German, Spanish, French and Simplified Chinese. The app asks for a language on first launch.

## Settings

Ctrl+, opens the settings window. It has five sections:

- **General:** theme (system, light, dark), language and the automatic update check.
- **Tabs and windows:** restoring tabs at launch, opening files in the existing window, tabs on the side, closing with Esc.
- **Reading:** Zen mode, keeping single line breaks, opening Marp documents as a presentation.
- **Editor:** line numbers, syntax highlighting and the side of the preview in Split view.
- **AI Lookup:** the providers that selected text can be sent to, and saved prompts.

## Moving around a document

With a document open, the **Files** button opens the tree on the left. It starts in the document's folder. Pick a different root from the folder icon, or go up a level with the up arrow. Only folders that contain a Markdown document, directly or in a subfolder, are listed. The tree shows Markdown and supported text files. Items starting with a dot and symbolic links are skipped.

**Outline** opens the document's headings on the right. It jumps to the heading while reading and to the matching line while editing. Drag the panel's left edge to resize it. In narrow windows the panels open over the document. The **…** menu holds the source view, paste, open URL, copy, PDF and settings.

On macOS every command is in the menu bar at the top of the screen. On Windows the **☰** button at the top left opens the main menu, which follows the theme. Use the arrow keys to move between sections and commands, Enter to choose and Esc to close. Drag the empty part of the top bar to move the window; double-click it to maximize or restore.

## Document graph and wikilinks

Ctrl+Shift+G, or **View → Document graph** in the main menu, shows the Markdown documents of a folder and the links between them in one picture. Each document is a dot and each link a line; well-connected documents are drawn larger and the open document in its own colour.

<div align="center"><img src=".github/assets/en/graph.png" width="760" alt="Document graph"></div>

Click a dot to open the document. Hovering brings out its neighbours, dragging moves it and the wheel zooms. The search box brings out the documents whose name matches, and Enter opens the best match.

The graph scans the folder open in the Files panel. With the panel closed it uses the pinned folder that holds the document, or else the document's own folder. Folders that start with a dot and folders such as `node_modules`, `target`, `dist` and `build` are skipped; at most 1500 documents are shown.

Obsidian-style links work in the preview and count in the graph: `[[Note]]`, `[[Note|shown text]]`, `[[Note#Heading]]` and `![[image.png]]`. A note is looked up by name anywhere in the folder, not only beside the document, and needs no extension.

## Working with notes

- **Backlinks:** the Outline panel also lists the documents that link to the open one.
- **Search in folder:** Ctrl+Shift+H searches every document in the folder and opens a result at its line.
- **Tags:** `#tag` and `tags:` in the front matter are clickable; a click searches the folder for the tag. The document graph can be filtered by tag.
- **Tasks:** clicking a checkbox in the preview changes the `- [ ]` line in the file.
- **Pasting images:** an image pasted into the editor is saved to an `images/` folder beside the document and linked.
- **Link preview:** hovering a link to another document shows the start of that document in a small card.
- **Diagrams:** a Mermaid diagram opens in a viewer that zooms and pans, and saves as SVG or PNG.
- **Export as HTML:** Ctrl+Shift+E writes the document, with its images and styles, to a single HTML file.
- **Print margins** are chosen under Settings → Reading.
- Files in WSL folders (`\\wsl$\…`) also reload by themselves when they change.

## Privacy and updates

The app works on local files offline. Opening a URL, remote images and sending selected text to an AI provider can use the network.

The update check asks the kodamelesi/mdV repository on GitHub each time the app starts and can be turned off in Settings. From version 0.8.2 on, updates are signed with MDViewer's own key. Versions 0.8.1 and earlier cannot receive them automatically; install the new setup package by hand once.

**What's new** in the main menu lists what changed in each release. It opens by itself once, the first time the app starts after an update.

## Building on Windows

You need Node.js, pnpm 11, Rust stable MSVC, Visual Studio C++ Build Tools, the Windows SDK and WebView2. To use Rust tools installed into this working folder, run the lines below in your PowerShell session. Skip this step if Rust is installed system-wide.

```powershell
$env:CARGO_HOME="$PWD\.tools\cargo"
$env:RUSTUP_HOME="$PWD\.tools\rustup"
$env:Path="$env:CARGO_HOME\bin;$env:Path"
```

```powershell
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm tauri build --bundles nsis
```

The output is `src-tauri/target/release/mdviewer.exe` and the files under `src-tauri/target/release/bundle/nsis/`. Use `pnpm tauri dev` for development.

## Building for macOS

The macOS version is built with GitHub Actions (`.github/workflows/macos.yml`). It runs by itself when a release is published: it attaches the universal `.dmg` and the updater package to the release and adds the macOS entries to `latest.json`. It can also be started by hand from the Actions tab. Signing the updater package needs the repository secret `TAURI_SIGNING_PRIVATE_KEY`; without it only the `.dmg` is made.

To build by hand on a Mac: `pnpm tauri build --target universal-apple-darwin --bundles app,dmg`.

## Publishing a signed release

The updater only accepts packages signed with the private key that matches the public key in `src-tauri/tauri.conf.json`. If you fork the repository, generate your own key and replace the `pubkey` field:

```powershell
pnpm tauri signer generate -w $HOME\.tauri\mdviewer.key
```

The version must be the same in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`. The text of the What's new window is in `src/lib/changelog.ts`; add the new release's notes at the top of the list. `pnpm test` fails if either is missing. For a signed build, pass the private key in the environment:

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content $HOME\.tauri\mdviewer.key -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
pnpm tauri build --bundles nsis --config src-tauri/tauri.release.conf.json
```

The build writes a `.sig` file next to the installer. The app reads updates from `latest.json` in the latest release; Tauri does not produce this file, so add it to the release by hand:

```json
{
  "version": "0.8.2",
  "pub_date": "2026-12-20T00:19:47Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<contents of the .sig file>",
      "url": "https://github.com/kodamelesi/mdV/releases/download/v0.8.2/MDViewer_0.8.2_x64-setup.exe"
    }
  }
}
```

Keep the private key out of the repository and back it up. If it is lost, installed copies will not accept new updates.
