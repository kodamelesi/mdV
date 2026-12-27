use std::collections::HashMap;
use tauri::{
    menu::{IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, Runtime,
};

/// Localized display labels for the native menu, keyed by the frontend's
/// `menu.*` message keys. Missing keys fall back to the English defaults.
pub type MenuLabels = HashMap<String, String>;

fn tr(labels: &MenuLabels, key: &str, fallback: &str) -> String {
    labels
        .get(key)
        .map(String::as_str)
        .unwrap_or(fallback)
        .to_string()
}

/// Label for a predefined item (Cut/Copy/Paste/…). Without a translation the
/// item keeps muda's built-in text, exactly as before localization existed.
fn predefined_label<'a>(labels: &'a MenuLabels, key: &str) -> Option<&'a str> {
    labels.get(key).map(String::as_str)
}

/// The keys each command has, by its id: `"graph" -> "Ctrl+Shift+G"`, as the
/// Shortcuts window writes them. "" is a command without keys.
pub type MenuKeys = HashMap<String, String>;

/// The keys the commands have before the user changes any: the same list as
/// `COMMANDS` in `src/lib/shortcuts.ts`, for the menu built before the page
/// has loaded.
pub fn default_keys() -> MenuKeys {
    [
        ("new_document", "Ctrl+T"),
        ("open", "Ctrl+O"),
        ("quick_open", "Ctrl+G"),
        ("paste_md", "Ctrl+Shift+V"),
        ("save", "Ctrl+S"),
        ("save_as", "Ctrl+Shift+S"),
        ("rename", "F2"),
        ("daily_note", "Ctrl+Shift+D"),
        ("from_template", "Ctrl+Shift+N"),
        ("tags", "Ctrl+Shift+L"),
        ("tasks", "Ctrl+Shift+K"),
        ("export_html", "Ctrl+Shift+E"),
        ("print", "Ctrl+P"),
        ("close_tab", "Ctrl+W"),
        ("quit", "Ctrl+Q"),
        ("find", "Ctrl+F"),
        ("folder_search", "Ctrl+Shift+H"),
        ("files", "Ctrl+Shift+B"),
        ("outline", "Ctrl+Shift+O"),
        ("graph", "Ctrl+Shift+G"),
        ("toggle_theme", "Ctrl+Shift+T"),
        ("zen", "Ctrl+Shift+F"),
        ("settings", "Ctrl+,"),
        ("palette", "Ctrl+Shift+P"),
        ("shortcuts", "F1"),
    ]
    .into_iter()
    .map(|(id, keys)| (id.to_string(), keys.to_string()))
    .collect()
}

/// A command's keys as a menu accelerator: `Ctrl+Shift+G` becomes
/// `CmdOrCtrl+Shift+G`, which is Cmd on macOS.
///
/// None on Windows: there the menu bar is hidden and the page handles every
/// shortcut itself. A menu accelerator would take the key before the page
/// sees it.
fn accelerator(keys: &MenuKeys, id: &str) -> Option<String> {
    if cfg!(windows) {
        return None;
    }
    let keys = keys.get(id).filter(|k| !k.is_empty())?;
    Some(
        keys.split('+')
            .map(|part| if part == "Ctrl" { "CmdOrCtrl" } else { part })
            .collect::<Vec<_>>()
            .join("+"),
    )
}

/// A menu item for the command `id`. The page is told its id when it is
/// chosen (`on_menu_event` in lib.rs). Keys the menu cannot read as an
/// accelerator are left out instead of failing the whole menu: the page
/// still handles them.
fn command<R: Runtime>(
    app: &AppHandle<R>,
    labels: &MenuLabels,
    keys: &MenuKeys,
    id: &str,
    label: &str,
    fallback: &str,
) -> tauri::Result<MenuItem<R>> {
    let text = tr(labels, label, fallback);
    if let Some(keys) = accelerator(keys, id) {
        if let Ok(item) = MenuItem::with_id(app, id, &text, true, Some(keys.as_str())) {
            return Ok(item);
        }
    }
    MenuItem::with_id(app, id, &text, true, None::<&str>)
}

pub fn create_menu<R: Runtime>(app: &AppHandle<R>) -> Result<Menu<R>, tauri::Error> {
    create_menu_with_labels(app, &MenuLabels::new())
}

pub fn create_menu_with_labels<R: Runtime>(
    app: &AppHandle<R>,
    labels: &MenuLabels,
) -> Result<Menu<R>, tauri::Error> {
    create_menu_with(app, labels, &default_keys())
}

/// Builds the full app menu: on macOS this is the menu bar at the top of the
/// screen, and it carries everything the ☰ menu has on Windows. When `labels`
/// (from the frontend's active locale) is non-empty the menu is built with
/// those labels, which is how the native menubar switches language; `keys`
/// are the shortcuts as the user set them.
pub fn create_menu_with<R: Runtime>(
    app: &AppHandle<R>,
    labels: &MenuLabels,
    keys: &MenuKeys,
) -> Result<Menu<R>, tauri::Error> {
    let item = |id: &str, label: &str, fallback: &str| command(app, labels, keys, id, label, fallback);
    let separator = || PredefinedMenuItem::separator(app);

    // macOS app menu (app name menu with Settings, Hide, Quit, etc.)
    let app_menu = Submenu::with_items(
        app,
        "MDViewer",
        true,
        &[
            &item("about", "menu.about", "About MDViewer")?,
            &item("check_updates", "menu.checkUpdates", "Check for Updates…")?,
            &separator()?,
            &item("settings", "settings.title", "Settings…")?,
            &separator()?,
            &PredefinedMenuItem::hide(app, predefined_label(labels, "menu.hide"))?,
            &PredefinedMenuItem::hide_others(app, predefined_label(labels, "menu.hideOthers"))?,
            &PredefinedMenuItem::show_all(app, predefined_label(labels, "menu.showAll"))?,
            &separator()?,
            // Custom Quit (not PredefinedMenuItem::quit) so Cmd+Q / menu Quit
            // ask the page instead of terminating outright — it guards
            // unsaved changes (#54).
            &item("quit", "menu.quit", "Quit MDViewer")?,
        ],
    )?;

    let file_menu = Submenu::with_items(
        app,
        tr(labels, "menu.file", "File"),
        true,
        &[
            &item("new_document", "empty.newDocument", "New Document")?,
            &item("open", "menu.open", "Open...")?,
            &item("open_folder", "workspace.folder", "Open Folder")?,
            &item("quick_open", "quickOpen.title", "Go to File…")?,
            &item("open_url", "empty.openUrl", "Open URL...")?,
            &item("paste_md", "menu.pasteMarkdown", "Paste Markdown...")?,
            &separator()?,
            &item("daily_note", "notes.dailyNote", "Daily Note")?,
            &item("calendar", "calendar.title", "Daily Note Calendar")?,
            &item("from_template", "notes.fromTemplate", "New from Template…")?,
            &separator()?,
            &item("save", "common.save", "Save")?,
            // Save As (#164): writes the active tab to a file the user picks
            // and moves the tab there.
            &item("save_as", "menu.saveAs", "Save As...")?,
            &item("rename", "rename.title", "Rename…")?,
            &item("history", "history.title", "Version History")?,
            &item("export_html", "menu.exportHtml", "Export as HTML…")?,
            &item("export_docx", "menu.exportDocx", "Export to Word…")?,
            &separator()?,
            // Native print dialog for the rendered document (#89).
            &item("print", "menu.print", "Print...")?,
            &separator()?,
            &item("close_tab", "menu.closeTab", "Close Tab")?,
            &item("close_all", "menu.closeAllTabs", "Close All Tabs")?,
        ],
    )?;

    // Undo / Redo (#182). Plain items on every platform that ask the frontend,
    // which answers from the editor's own history. muda's built-in items don't
    // work here: Linux has none, macOS's `undo:` never reaches the editor as a
    // `historyUndo` beforeinput in WKWebView (the menu click did nothing), and
    // Windows' only replays a Ctrl+Z keystroke. No accelerator: the menu would
    // take Cmd/Ctrl+Z away from the webview, where every text field already
    // handles it.
    let undo = MenuItem::with_id(app, "undo", tr(labels, "menu.undo", "Undo"), true, None::<&str>)?;
    let redo = MenuItem::with_id(app, "redo", tr(labels, "menu.redo", "Redo"), true, None::<&str>)?;

    let edit_menu = Submenu::with_items(
        app,
        tr(labels, "menu.edit", "Edit"),
        true,
        &[
            &undo,
            &redo,
            &separator()?,
            &PredefinedMenuItem::cut(app, predefined_label(labels, "menu.cut"))?,
            &PredefinedMenuItem::copy(app, predefined_label(labels, "menu.copy"))?,
            &PredefinedMenuItem::paste(app, predefined_label(labels, "menu.paste"))?,
            &PredefinedMenuItem::select_all(
                app,
                predefined_label(labels, "menu.selectAll"),
            )?,
            &separator()?,
            &item("find", "menu.find", "Find...")?,
            &item("folder_search", "folderSearch.title", "Search in Folder")?,
            &separator()?,
            &item("table_insert", "table.insert", "Insert Table")?,
            &item("table_row", "table.row", "Add Table Row")?,
            &item("table_column", "table.column", "Add Table Column")?,
            &item("table_delete_row", "table.deleteRow", "Delete Table Row")?,
            &item("table_delete_column", "table.deleteColumn", "Delete Table Column")?,
            &item("table_format", "table.format", "Align Table")?,
        ],
    )?;

    let view_menu = Submenu::with_items(
        app,
        tr(labels, "menu.view", "View"),
        true,
        &[
            &item("files", "workspace.files", "Files")?,
            &item("outline", "workspace.outline", "Outline")?,
            &item("graph", "graph.title", "Document Graph")?,
            &item("tags", "tags.title", "Tags")?,
            &item("tasks", "tasks.title", "Tasks")?,
            &item("beside", "beside.title", "Show a Document Beside…")?,
            &separator()?,
            &item("toggle_theme", "menu.toggleTheme", "Toggle Theme")?,
            &item("zen", "menu.zenMode", "Zen Mode")?,
            &separator()?,
            &PredefinedMenuItem::fullscreen(
                app,
                predefined_label(labels, "menu.fullscreen"),
            )?,
        ],
    )?;

    // Standard macOS "Window" menu. The submenu MUST use Tauri's
    // `WINDOW_SUBMENU_ID` so that `AppHandle::set_menu` registers it as the
    // NSApp windows menu (`set_as_windows_menu_for_nsapp`). That registration
    // is what makes macOS inject the standard window commands — including the
    // Sequoia "Move & Resize" window-tiling shortcuts (fn+Control+arrows) — and
    // the live window list. Without a submenu carrying this id the tiling
    // shortcuts (and Cmd+M minimize) never exist for the app.
    //
    // `close_window` is intentionally omitted: its default accelerator is
    // Cmd+W, which the app already binds in the File menu to "Close Tab".
    //
    // Not built on Linux. Its two entries, `minimize` and `maximize`, are
    // documented by muda as "Linux: Unsupported" — GTK creates nothing for
    // them, so the menu opened as an empty panel (#62, Ubuntu screenshot).
    // Windows implements both, so it keeps the submenu.
    #[cfg(not(target_os = "linux"))]
    let window_menu = Submenu::with_id_and_items(
        app,
        tauri::menu::WINDOW_SUBMENU_ID,
        tr(labels, "menu.window", "Window"),
        true,
        &[
            &PredefinedMenuItem::minimize(
                app,
                predefined_label(labels, "menu.minimize"),
            )?,
            &PredefinedMenuItem::maximize(
                app,
                predefined_label(labels, "menu.maximize"),
            )?,
        ],
    )?;

    let help_menu = Submenu::with_items(
        app,
        tr(labels, "workspace.help", "Help"),
        true,
        &[
            &item("palette", "palette.title", "Command Palette…")?,
            &item("shortcuts", "shortcuts.title", "Keyboard Shortcuts")?,
            &item("whats_new", "whatsNew.title", "What’s New")?,
        ],
    )?;

    #[cfg(not(target_os = "linux"))]
    let items: [&dyn IsMenuItem<R>; 6] = [&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu, &help_menu];
    #[cfg(target_os = "linux")]
    let items: [&dyn IsMenuItem<R>; 5] = [&app_menu, &file_menu, &edit_menu, &view_menu, &help_menu];

    let menu = Menu::with_items(app, &items)?;

    Ok(menu)
}

/// Rebuilds the native menubar with the given labels and shortcuts. Called by
/// the frontend whenever the user changes the interface language or a
/// shortcut. Without `keys` (an older page) the built-in ones are used.
#[tauri::command]
pub fn set_menu_language(app: tauri::AppHandle, labels: MenuLabels, keys: Option<MenuKeys>) -> Result<(), String> {
    let keys = keys.unwrap_or_else(default_keys);
    let menu = create_menu_with(&app, &labels, &keys).map_err(|e| e.to_string())?;
    install_menu(&app, menu).map_err(|e| e.to_string())
}

pub fn install_menu(app: &AppHandle, menu: Menu<tauri::Wry>) -> tauri::Result<()> {
    app.set_menu(menu)?;
    // Windows draws its own ☰ menu in the page; the native one stays hidden.
    #[cfg(windows)]
    app.hide_menu()?;
    Ok(())
}
