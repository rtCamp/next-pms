/**
 * The editor kit the content was written with: `"comment"` for comments, notes and
 * status updates (frappe-ui's CommentKit), `"richText"` for long-form fields with
 * tables, task lists and highlights (see `richTextExtensions()`).
 */
export type RichTextKitName = "comment" | "richText";

/** How the content is written: the editor's HTML, or Markdown, e.g. from another app. */
export type RichTextFormat = "html" | "markdown";

export interface RichTextProps {
  /** HTML written with the editor, e.g. a comment's content, or Markdown with `format`. */
  content: string;
  /** Default: `"html"`. */
  format?: RichTextFormat;
  /** The kit the content was written with. Default: `"comment"`. */
  kit?: RichTextKitName;
}
