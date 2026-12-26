import { invoke } from "@tauri-apps/api/core";

/** An earlier version of a document, kept when a save replaced it. */
export interface Version {
  id: string;
  /** When this text was written to the document, in milliseconds. */
  written: number;
  size: number;
}

/** The earlier versions of a document, the latest first. */
export function listVersions(path: string): Promise<Version[]> {
  return invoke<Version[]>("list_versions", { path });
}

export function readVersion(path: string, id: string): Promise<string> {
  return invoke<string>("read_version", { path, id });
}

/** Delete every earlier version of a document; the document itself stays. */
export function deleteVersions(path: string): Promise<void> {
  return invoke("delete_versions", { path });
}
