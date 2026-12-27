<div align="center">

<img src="src/lib/assets/mark.svg" width="88" alt="">

# MDViewer

A Markdown viewer and editor for Windows, macOS and Linux.

[![Release](https://img.shields.io/github/v/release/kodamelesi/mdV?style=flat-square)](https://github.com/kodamelesi/mdV/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kodamelesi/mdV/total?style=flat-square)](https://github.com/kodamelesi/mdV/releases)
[![License](https://img.shields.io/github/license/kodamelesi/mdV?style=flat-square)](LICENSE)
![Windows](https://img.shields.io/badge/Windows-x64-blue?style=flat-square)
![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-lightgrey?style=flat-square&logo=apple)
![Linux](https://img.shields.io/badge/Linux-x64-E95420?style=flat-square&logo=linux&logoColor=white)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri)](https://tauri.app)

**English** · [Türkçe](README.md)

**[Download the latest version](https://github.com/kodamelesi/mdV/releases/latest)** · [Website](https://kodamelesi.github.io/mdV/en/)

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
<tr>
<td><img src=".github/assets/en/palette.png" alt="Command palette"></td>
<td><img src=".github/assets/en/callouts.png" alt="Callouts"></td>
</tr>
<tr>
<td align="center"><em>Command palette</em></td>
<td align="center"><em>Callouts</em></td>
</tr>
<tr>
<td><img src=".github/assets/en/table.png" alt="Table editing"></td>
<td><img src=".github/assets/en/replace.png" alt="Find and replace in the folder"></td>
</tr>
<tr>
<td align="center"><em>Table editing</em></td>
<td align="center"><em>Find and replace in the folder</em></td>
</tr>
</table>

## Download

The latest version is on the [Releases](https://github.com/kodamelesi/mdV/releases/latest) page.

- `MDViewer_<version>_x64-setup.exe` installs the app and associates `.md`, `.markdown`, `.mdown` and `.mkd` files with MDViewer.
- `MDViewer-portable.zip` needs no installation; run the `MDViewer.exe` inside it.
- `MDViewer_<version>_macos-universal.dmg` is for macOS (Apple Silicon and Intel). Open it and drag MDViewer to the Applications folder.
- `MDViewer_<version>_amd64.AppImage` and `MDViewer_<version>_amd64.deb` are for Linux (x86-64). Make the AppImage executable and run it (`chmod +x`); the `.deb` installs on Debian and Ubuntu with `sudo apt install ./MDViewer_<version>_amd64.deb`. The Linux version has been tried on Ubuntu 26.04. Both update themselves; an install from the `.deb` asks for the administrator password when it does.

On macOS it can also be installed with Homebrew, which takes care of the "first launch" step below as well:

```sh
brew install --cask kodamelesi/tap/mdviewer
```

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

## Commands and the editor

- **Command palette:** Ctrl+Shift+P finds and runs any command of the app as you type.
- **Go to file:** Ctrl+G opens a document of the folder from a few letters of its name.
- **Link and tag suggestions:** in the editor, `[[` lists the documents of the folder, and `#` with a letter lists its tags. The arrows move, Enter or Tab chooses, Esc closes the list.
- **Tables:** in the editor, Tab goes to the next cell of a table and Shift+Tab to the previous one; Enter goes down a row and adds one after the last. The columns are lined up on the way. Inserting a table and adding or deleting rows and columns are in the command palette.
- **Saving automatically:** turned on under Settings → Editor; it writes to the file two seconds after you stop typing and when you leave the window.
- **Recovery:** unsaved text is kept aside. If the app ends without asking (a crash, a power cut), it comes back at the next start.
- **Version history:** each save keeps the text it replaces. File menu → Version History lists the earlier versions by date, shows line by line what going back would change, and restores the chosen one. The last 50 versions of a document are kept, for at most 90 days; automatic saves become one version every five minutes.
- **Spelling:** switched on under Settings → Editor. Words the system's spelling checker does not know are underlined where you write; it usually knows the system's language only. Shift+right-click shows its suggestions.
- **Callouts:** Obsidian blocks such as `> [!note]`, `> [!tip]` and `> [!warning]` are drawn as coloured boxes; `> [!note]-` starts folded.

## Working with notes

- **Renaming:** F2 gives the open document a new name and updates the `[[wiki]]` and Markdown links to it in the folder.
- **Replace in folder:** the replace field of Search in Folder changes the found text in every document, after asking.
- **Daily note:** Ctrl+Shift+D opens today's note, making it first when it is not there.
- **Daily note calendar:** shows a month with the days that have a note marked. Choosing a day opens its note, making it first when it is not there.
- **Tasks:** Ctrl+Shift+K gathers every `- [ ]` task of the folder on one page, by document. Clicking a box ticks the task in its own document.
- **Two documents side by side:** the View menu, the right-click menu of the page, or that of a tab, shows a second document beside the one in front.
- **Templates:** Ctrl+Shift+N starts a new document from one in the `Templates` folder. `{{date}}`, `{{time}}` and `{{title}}` are filled in; a template named "Daily" starts the daily notes. The folders are changed under Settings → Editor.
- **Tag list:** Ctrl+Shift+L lists the folder's tags with their counts; choosing one lists the documents that carry it.
- **Backlinks:** the Outline panel also lists the documents that link to the open one.
- **Search in folder:** Ctrl+Shift+H searches every document in the folder and opens a result at its line.
- **Tags:** `#tag` and `tags:` in the front matter are clickable; a click searches the folder for the tag. The document graph can be filtered by tag.
- **Embedded notes:** `![[Note]]` shows that note inside the document, `![[Note#Heading]]` only that part of it.
- **Tasks:** clicking a checkbox in the preview changes the `- [ ]` line in the file.
- **Pasting images:** an image pasted into the editor is saved to an `images/` folder beside the document and linked.
- **Colour preview:** hovering a colour code such as `#1A1B26`, `rgb(26, 27, 38)` or `hsl(235, 19%, 13%)` shows the colour in a small card.
- **Link preview:** hovering a link to another document shows the start of that document in a small card.
- **Diagrams:** a Mermaid diagram opens in a viewer that zooms and pans, and saves as SVG or PNG.
- **Export as HTML:** Ctrl+Shift+E writes the document, with its images and styles, to a single HTML file.
- **Export to Word:** the File menu writes the document as a .docx. Headings, lists, tables and formulas can be edited in Word; diagrams become pictures.
- **Print margins** are chosen under Settings → Reading.
- Files in WSL folders (`\\wsl$\…`) also reload by themselves when they change.

## Privacy

MDViewer has no telemetry: it does not collect or send usage data, crash reports or a device identifier. There is no account. Your documents, settings, recent files, reading position and recovery drafts stay on your computer. Earlier versions of documents are kept there too, unencrypted, in the app's own data folder; the Version History window can delete those of a document.

The app works on local files offline. It uses the network only in these cases:

| When | Where | What is sent |
| --- | --- | --- |
| The update check at launch, and downloading an update | GitHub | The request only. Can be turned off in Settings. |
| Opening a document from a URL | The GitHub, Gist, GitLab or Bitbucket address you typed | The request only |
| A document with remote images | The server that holds the image | The request only |
| Searching the web or asking an AI provider | The site you chose; it opens in your browser | The text you selected |

With every request the other server sees your IP address, as with any web request. Connections from inside the app to other addresses are blocked by its content security policy.

On Windows the interface is drawn by Microsoft's WebView2 component; its own diagnostic settings belong to Windows and are outside MDViewer's control.

## Updates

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

## Publishing a release

Releases are built with GitHub Actions (`.github/workflows/release.yml`): the Windows installer and portable zip, a universal `.dmg` for macOS, and an AppImage and `.deb` for Linux. Nothing has to be built on your own machine.

1. Set the same version number in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
2. Add the text of the What's New window at the top of the list in `src/lib/changelog.ts`. If either is missing, `pnpm test` fails and no release is made.
3. If you like, write the text of the release page in `.github/release-notes/<version>.md`; without it GitHub makes one from the commits.
4. Commit and push, then push the version's tag:

```powershell
git tag v0.11.0
git push origin v0.11.0
```

The workflow runs the tests, builds the three platforms and, when all are done, publishes the release with its files and the `latest.json` the app reads for updates. If Windows or macOS fails to build, no release is made; if Linux fails, the release goes out without it. Started by hand from the Actions tab it only builds, and keeps the files for a week.

The same run also makes the winget manifests and the Homebrew cask, as `package-manifests` (`scripts/release-manifests.mjs`).

The macOS package is not signed with an Apple Developer ID, only locally (ad hoc). To build by hand on a Mac: `pnpm tauri build --target universal-apple-darwin --bundles app,dmg`.

### The update key

Automatic updates only accept packages signed with the private key that matches the public key in `src-tauri/tauri.conf.json`. The workflow takes that key from the repository secret `TAURI_SIGNING_PRIVATE_KEY`. If you fork the repository, generate your own key, replace the `pubkey` field and add the private key to your repository as a secret:

```powershell
pnpm tauri signer generate -w $HOME\.tauri\mdviewer.key
gh secret set TAURI_SIGNING_PRIVATE_KEY < $HOME\.tauri\mdviewer.key
```

Never commit the private key, and keep a backup. If the key is lost, installed copies will not accept new updates.
