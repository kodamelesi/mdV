import { translate } from "../i18n";

/** The English labels. With custom buttons the dialog resolves to the label
 *  string of the button that was clicked, not to "Yes"/"No"/"Cancel". */
export const SAVE_LABEL = "Save";
export const DISCARD_LABEL = "Discard";
export const CANCEL_LABEL = "Cancel";
export const OVERWRITE_LABEL = "Overwrite";

/** The labels in the interface language, including Cancel. Each prompt
 *  reads them once and compares the result against the same strings it showed. */
function labels() {
  return {
    save: translate("common.save"),
    discard: translate("page.discard"),
    overwrite: translate("page.overwrite"),
    cancel: translate("common.cancel"),
  };
}

export type UnsavedChoice = "save" | "discard" | "cancel";

/** Save / Discard / Cancel on unsaved edits. Anything other than an explicit
 *  Save or Discard is a cancel — including Escape, the close box, an
 *  unrecognised result and a dialog that fails to open. */
export async function promptUnsaved(message: string, title = "Unsaved changes"): Promise<UnsavedChoice> {
  try {
    const { message: dialog } = await import("../stores/messages");
    const label = labels();
    const choice = await dialog(message, {
      title,
      kind: "warning",
      buttons: { yes: label.save, no: label.discard, cancel: label.cancel },
    });
    if (choice === label.save) return "save";
    if (choice === label.discard) return "discard";
    return "cancel";
  } catch (err) {
    console.error("Unsaved-changes dialog failed:", err);
    return "cancel";
  }
}

/** Overwrite / Cancel when the file changed on disk under unsaved edits (#97).
 *  There is no third answer here — not overwriting just leaves the edits in the
 *  tab — so this one is two buttons. True only on an explicit Overwrite. */
export async function promptOverwrite(message: string, title = "File changed on disk"): Promise<boolean> {
  try {
    const { message: dialog } = await import("../stores/messages");
    const label = labels();
    const choice = await dialog(message, {
      title,
      kind: "warning",
      buttons: { ok: label.overwrite, cancel: label.cancel },
    });
    return choice === label.overwrite;
  } catch (err) {
    console.error("File-changed dialog failed:", err);
    return false;
  }
}
