<div align="center">

<img src="src/lib/assets/mark.svg" width="88" alt="">

# MDViewer

A Markdown viewer and editor for Windows.

[![Release](https://img.shields.io/github/v/release/kodamelesi/mdV?style=flat-square)](https://github.com/kodamelesi/mdV/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kodamelesi/mdV/total?style=flat-square)](https://github.com/kodamelesi/mdV/releases)
[![License](https://img.shields.io/github/license/kodamelesi/mdV?style=flat-square)](LICENSE)
![Windows](https://img.shields.io/badge/Windows-x64-blue?style=flat-square)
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

WebView2 Runtime is required. The installers carry no Windows code signature, so SmartScreen may show a warning the first time you run them.

## Usage

Drag and drop local files, open them with Ctrl+O, or pass a file as the first command-line argument. Ctrl+E switches to editing and Ctrl+S saves. In Split view the live preview can sit on the right or the left. To make a PDF, choose Microsoft Print to PDF in the print dialog.

Code blocks are highlighted, math is rendered with KaTeX and diagrams with Mermaid. Documents with `marp: true` in their front matter can open as a presentation.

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

On Windows the **☰** button at the top left opens the main menu, which follows the theme. Use the arrow keys to move between sections and commands, Enter to choose and Esc to close. Drag the empty part of the top bar to move the window; double-click it to maximize or restore.

## Privacy and updates

The app works on local files offline. Opening a URL, remote images and sending selected text to an AI provider can use the network.

The update check asks the kodamelesi/mdV repository on GitHub each time the app starts and can be turned off in Settings. From version 0.8.2 on, updates are signed with MDViewer's own key. Versions 0.8.1 and earlier cannot receive them automatically; install the new setup package by hand once.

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

## Publishing a signed release

The updater only accepts packages signed with the private key that matches the public key in `src-tauri/tauri.conf.json`. If you fork the repository, generate your own key and replace the `pubkey` field:

```powershell
pnpm tauri signer generate -w $HOME\.tauri\mdviewer.key
```

The version must be the same in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`. For a signed build, pass the private key in the environment:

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
