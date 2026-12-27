import { invoke } from "@tauri-apps/api/core";

export interface FolderTask {
  name: string;
  path: string;
  rel_path: string;
  /** The line the task is on, from 0. */
  line: number;
  /** What stands after the box, as written. */
  text: string;
  state: "open" | "doing" | "done";
}

/** Every task in the Markdown documents of `folder`. */
export function listTasks(folder: string): Promise<{ tasks: FolderTask[]; truncated: boolean }> {
  return invoke("list_tasks", { folder });
}
