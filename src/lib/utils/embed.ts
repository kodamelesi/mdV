/** A note, or a part of one, to be shown inside another document. */
export interface Embed {
  title: string;
  /** Rendered and sanitised. */
  html: string;
  /** The note's file. */
  path: string;
}
