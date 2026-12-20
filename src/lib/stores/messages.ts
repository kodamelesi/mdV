import { get, writable } from "svelte/store";
import { translate } from "../i18n";

type Options = {
  title: string;
  kind: "warning" | "info" | "error";
  buttons: { yes?: string; no?: string; ok?: string; cancel?: string };
};
export const pendingMessage = writable<(Options & {
  text: string;
  finish: (label?: string) => void;
}) | null>(null);

export function message(text: string, options: Options): Promise<string> {
  // A repeated close command must never displace an unanswered save prompt.
  if (get(pendingMessage)) return Promise.resolve("");
  return new Promise(resolve => {
    const finish = (label = options.buttons.cancel ?? "") => {
      if (get(pendingMessage)?.finish !== finish) return;
      pendingMessage.set(null);
      resolve(label);
    };
    pendingMessage.set({ ...options, text, finish });
  });
}

export function notifyMessage(text: string, kind: "info" | "error" = "error") {
  return message(text, { title: "MDViewer", kind, buttons: { ok: translate("common.close") } });
}

export async function confirmAction(text: string, title: string) {
  return (await message(text, {
    title, kind: "warning", buttons: { ok: title, cancel: translate("common.cancel") }
  })) === title;
}
