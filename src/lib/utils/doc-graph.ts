/**
 * The document graph: which Markdown documents of a folder link to which.
 * `scan_document_links` (Rust) reads the folder and returns each document with
 * its link targets as written; this file turns that into nodes and edges, and
 * lays them out. Pure functions, no Tauri and no DOM.
 */

/** One document as `scan_document_links` returns it. */
export interface ScannedFile {
  name: string;
  path: string;
  rel_path: string;
  /** `[text](target)` targets, without URLs. */
  links: string[];
  /** `[[target]]` targets. */
  wikilinks: string[];
  /** `#tag`s and front-matter tags, without the `#`. */
  tags?: string[];
}

export interface DocumentLinks {
  files: ScannedFile[];
  truncated: boolean;
}

export interface GraphNode {
  path: string;
  /** File name without its extension. */
  label: string;
  /** Folder below the scanned root, `/`-separated; "" at the root. */
  folder: string;
  /** Indexes of the documents this one links to or is linked from. */
  neighbours: number[];
  /** The document's tags, lower-cased. */
  tags: string[];
}

/** The tags of a graph with how many documents carry each, most used first. */
export function tagCounts(nodes: GraphNode[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const node of nodes) for (const tag of node.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/**
 * Whether a document with `tags` is found by the search `#wanted`: it has
 * that tag or one below it (`#work` finds `work/plan`).
 */
export function hasTag(tags: string[], wanted: string): boolean {
  const tag = wanted.toLocaleLowerCase().replace(/^#/, "").replace(/\/+$/, "");
  return !!tag && tags.some((t) => t === tag || t.startsWith(tag + "/"));
}

export interface DocumentGraph {
  nodes: GraphNode[];
  /** Pairs of node indexes, each pair once, lower index first. */
  edges: [number, number][];
}

const MARKDOWN_EXT = /\.(md|markdown|mdown|mkd|mdx)$/i;

/** Compared form of a path: `/` separators, lower case, no trailing slash. */
function norm(path: string): string {
  return path.replace(/^\\\\\?\\/, "").replaceAll("\\", "/").toLowerCase().replace(/\/+$/, "");
}

function dirOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}

function isAbsolute(path: string): boolean {
  return path.startsWith("/") || /^[a-z]:\//i.test(path);
}

/** Resolve `.` and `..` in an already normalised path. */
function collapse(path: string): string {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "." || (part === "" && out.length)) continue;
    if (part === "..") {
      if (out.length > 1 || (out.length === 1 && out[0] !== "" && !/^[a-z]:$/.test(out[0]))) out.pop();
    } else out.push(part);
  }
  return out.join("/");
}

function decode(target: string): string {
  try {
    return decodeURI(target);
  } catch {
    return target;
  }
}

/**
 * The document a `[[target]]` names, as Obsidian finds it: by its path from
 * the root, else by the end of its path (so a bare name matches anywhere in
 * the folder). The extension is optional and case never matters. When several
 * documents match, the one beside the linking document wins, then the one
 * nearest the root.
 */
export function resolveWikilink(target: string, fromPath: string, files: ScannedFile[]): string | null {
  const wanted = norm(target.trim()).replace(/^(\.?\/)+/, "");
  if (!wanted) return null;
  const fromDir = dirOf(norm(fromPath));
  let best: { path: string; rank: number; rel: string } | null = null;
  for (const file of files) {
    const rel = norm(file.rel_path);
    const bare = rel.replace(MARKDOWN_EXT, "");
    const exact = rel === wanted || bare === wanted;
    const tail = rel.endsWith("/" + wanted) || bare.endsWith("/" + wanted);
    if (!exact && !tail) continue;
    const beside = dirOf(norm(file.path)) === fromDir;
    const rank = (exact ? 0 : beside ? 1 : 2) * 1000 + rel.split("/").length;
    if (!best || rank < best.rank || (rank === best.rank && rel < best.rel)) best = { path: file.path, rank, rel };
  }
  return best?.path ?? null;
}

/** Nodes and edges for the documents of one scanned folder. */
export function buildGraph(files: ScannedFile[]): DocumentGraph {
  const index = new Map<string, number>();
  files.forEach((file, i) => index.set(norm(file.path), i));
  const nodes: GraphNode[] = files.map((file) => ({
    path: file.path,
    label: file.name.replace(MARKDOWN_EXT, ""),
    folder: dirOf(file.rel_path.replaceAll("\\", "/")),
    neighbours: [],
    tags: [...new Set((file.tags ?? []).map((tag) => tag.toLocaleLowerCase()))],
  }));
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  const connect = (from: number, to: number | undefined) => {
    if (to === undefined || to === from) return;
    const a = Math.min(from, to);
    const b = Math.max(from, to);
    const id = a + ":" + b;
    if (seen.has(id)) return;
    seen.add(id);
    edges.push([a, b]);
    nodes[a].neighbours.push(b);
    nodes[b].neighbours.push(a);
  };
  files.forEach((file, i) => {
    for (const to of linkTargets(file, files, index)) connect(i, to);
  });
  return { nodes, edges };
}

/** Indexes of the documents `file` links to, as often as it links to them. */
function linkTargets(file: ScannedFile, files: ScannedFile[], index: Map<string, number>): number[] {
  const out: number[] = [];
  const dir = dirOf(norm(file.path));
  for (const link of file.links) {
    const target = norm(decode(link));
    const full = collapse(isAbsolute(target) ? target : dir + "/" + target);
    const to = index.get(full) ?? index.get(full + ".md");
    if (to !== undefined) out.push(to);
  }
  for (const link of file.wikilinks) {
    const path = resolveWikilink(link, file.path, files);
    const to = path === null ? undefined : index.get(norm(path));
    if (to !== undefined) out.push(to);
  }
  return out;
}

export interface Backlink {
  path: string;
  /** File name without its extension. */
  label: string;
  /** Folder below the scanned root, `/`-separated; "" at the root. */
  folder: string;
}

/**
 * The documents that link to the one at `path`, by name. A document's links
 * to itself do not count.
 */
export function backlinksOf(files: ScannedFile[], path: string): Backlink[] {
  const index = new Map<string, number>();
  files.forEach((file, i) => index.set(norm(file.path), i));
  const target = index.get(norm(path));
  if (target === undefined) return [];
  return files
    .filter((file, i) => i !== target && linkTargets(file, files, index).includes(target))
    .map((file) => ({
      path: file.path,
      label: file.name.replace(MARKDOWN_EXT, ""),
      folder: dirOf(file.rel_path.replaceAll("\\", "/")),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

// --- Layout -----------------------------------------------------------------

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Held in place, while the user drags it. */
  fixed?: boolean;
}

const LINK_LENGTH = 54;
const REPEL = 260;
/** Bodies further apart than this do not push each other. */
const REACH = 520;
const GRAVITY = 0.035;
/** How many times harder the middle pulls a document without links. */
const LONE_PULL = 4;

/** Starting places on a sunflower spiral: spread out, and always the same. */
export function seedBodies(count: number): Body[] {
  return Array.from({ length: count }, (_, i) => {
    const r = 14 * Math.sqrt(i + 0.5);
    const a = i * 2.399963;
    return { x: r * Math.cos(a), y: r * Math.sin(a), vx: 0, vy: 0 };
  });
}

/**
 * One step of the layout: documents push each other apart, a link pulls its
 * two ends together and everything drifts towards the middle, so documents
 * without links stay in view. `alpha` runs from 1 (hot) down to 0 (settled).
 */
export function stepLayout(bodies: Body[], graph: DocumentGraph, alpha: number): void {
  const n = bodies.length;
  for (let i = 0; i < n; i++) {
    const a = bodies[i];
    for (let j = i + 1; j < n; j++) {
      const b = bodies[j];
      let dx = a.x - b.x;
      let dy = a.y - b.y;
      if (dx > REACH || dx < -REACH || dy > REACH || dy < -REACH) continue;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) {
        // On top of each other: push apart in a fixed direction.
        dx = ((i * 7 + j) % 5) - 2 || 1;
        dy = ((i + j * 3) % 5) - 2 || -1;
        d2 = dx * dx + dy * dy;
      }
      const f = (alpha * REPEL) / d2;
      a.vx += dx * f;
      a.vy += dy * f;
      b.vx -= dx * f;
      b.vy -= dy * f;
    }
  }
  for (const [s, t] of graph.edges) {
    const a = bodies[s];
    const b = bodies[t];
    const dx = b.x + b.vx - a.x - a.vx;
    const dy = b.y + b.vy - a.y - a.vy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const strength = 0.7 / Math.min(graph.nodes[s].neighbours.length, graph.nodes[t].neighbours.length);
    const f = ((d - LINK_LENGTH) / d) * alpha * strength * 0.5;
    a.vx += dx * f;
    a.vy += dy * f;
    b.vx -= dx * f;
    b.vy -= dy * f;
  }
  for (let i = 0; i < n; i++) {
    const body = bodies[i];
    if (body.fixed) {
      body.vx = body.vy = 0;
      continue;
    }
    // Nothing but this pull holds a document without links, and the linked
    // ones all push it away: pull it harder, or it ends up far off on its own.
    const pull = (graph.nodes[i].neighbours.length ? GRAVITY : GRAVITY * LONE_PULL) * alpha;
    body.vx = (body.vx - body.x * pull) * 0.6;
    body.vy = (body.vy - body.y * pull) * 0.6;
    body.x += body.vx;
    body.y += body.vy;
  }
}

/** Radius of a document's dot: more links, bigger dot. */
export function nodeRadius(node: GraphNode): number {
  return 3.5 + Math.sqrt(node.neighbours.length) * 1.7;
}
