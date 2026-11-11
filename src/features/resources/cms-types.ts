/**
 * Public response shapes. The website can copy this file as-is; it has no imports.
 */

type Accent = "red" | "yellow" | "green" | "blue";
type Status = "draft" | "published";
type ContentKind = "article" | "file";

interface Group {
    /** URL segment and page anchor, e.g. `lesson-plans`. */
    slug: string;
    /** Card heading and sidebar label. */
    title: string;
    /** Short pill above the title, 1–2 words. */
    tag: string;
    /** One sentence on the index card. */
    blurb: string;
    accent: Accent;
    /** Position on the index page and in the sidebar, lowest first (1-based). */
    order: number;
    status: Status;
}
interface ContentFile {
    /** Absolute download URL. */
    url: string;
    /** Size in bytes, when known. */
    byteSize: number | null;
    /** File type, e.g. `pdf`, `pptx`, `docx`, `png`. */
    type: string;
    /** File name for display. */
    name: string;
}
interface ContentItem {
    kind: ContentKind;
    /** The group's slug. */
    group: string;
    /** Unique within its group; the page is `/resources/<group>/<slug>`. */
    slug: string;
    title: string;
    /** ≤ 160 characters. */
    description: string;
    /** Position in its group, lowest first (1-based); drives prev/next. */
    order: number;
    status: Status;
    /** ISO timestamp of the content's last change. */
    updatedAt: string;
    /** Articles: Ro/Box Markdown. */
    body?: string;
    /** Files: the download. */
    file?: ContentFile;
}
interface Redirect {
    /** Old path, e.g. `/resources/lesson-plans/old-slug`. */
    from: string;
    /** Current path. */
    to: string;
    /** ISO time the rename was seen. */
    at: string;
}
interface Issue {
    severity: "error" | "warning";
    /** `group/<slug>` or `content/<group>/<slug>`. */
    target: string;
    message: string;
}

export type { Accent, ContentFile, ContentItem, ContentKind, Group, Issue, Redirect, Status };
