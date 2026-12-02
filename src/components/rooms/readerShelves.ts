/**
 * The Reading Room's shelves.
 *
 * Kept out of `RoomDomSpace.tsx` so that file exports components only — a module
 * that mixes component and data exports breaks React Fast Refresh.
 */

export interface ReaderShelf {
  id: string;
  title: string;
  kind: "Magazine" | "Interview" | "Report" | "Archive";
  detail: string;
  to?: string;
  href?: string;
}

export const READER_SHELVES: ReaderShelf[] = [
  {
    id: "reader-magazine",
    title: "RADAR Magazine",
    kind: "Magazine",
    detail: "Long-form culture, cover features and the current issue.",
    to: "/network/magazine",
  },
  {
    id: "reader-interviews",
    title: "Interviews",
    kind: "Interview",
    detail: "Artist conversations, studio sessions and the people behind the signal.",
    to: "/network/interviews",
  },
  {
    id: "reader-articles",
    title: "Articles",
    kind: "Report",
    detail: "Reporting and analysis from across the RADAR network.",
    to: "/network/articles",
  },
  {
    id: "reader-archive",
    title: "The Archive",
    kind: "Archive",
    detail: "Everything published, kept and readable.",
    href: "https://radarcharts.net/ontheradar/articles",
  },
];
