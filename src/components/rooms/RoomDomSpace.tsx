import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, Compass, Radio, Sparkles } from "lucide-react";
import { RoomCustomizerDock } from "@/components/rooms/RoomCustomizerDock";
import { ROOMS } from "@/config/environment/rooms";
import type { RoomId } from "@/config/environment/types";
import type { CustomizableRoomKey } from "@/lib/roomBuilder";

/**
 * RoomDomSpace — the DOM layer of a room.
 * ======================================
 *
 * Every room in RADARMe is a *space*, not a page: a 3D stage you step into,
 * and a DOM layer that carries the room's actual content. The DOM layer was
 * built for each room and then lost when the routes were reduced to a bare
 * stage mount. This component restores it, driven by the room registry so a
 * room's DOM is never hand-written twice.
 *
 * It renders:
 *
 *   1. The room's own header — number, title, subtitle, purpose.
 *   2. The room's declared destinations, as the room's furniture.
 *   3. The room's element workspace (the restored "populate your room" dock),
 *      which is what the original room DOM was built around.
 *
 * The 3D stage stays mounted behind it; this layer is the room's interior.
 */

export interface RoomDomSpaceProps {
  roomId: RoomId;
  /** Which customizable loadout this room uses. */
  roomKey: CustomizableRoomKey;
  /** Optional extra content rendered between the header and the dock. */
  children?: React.ReactNode;
  /** Hide the element workspace (for rooms that are pure content). */
  hideWorkspace?: boolean;
  /**
   * Hide the room header.
   *
   * Some stages paint the room's identity into the 3D scene itself (the
   * showroom billboard, the lounge's wall lettering). Repeating the title in
   * the DOM sheet would stack two headers in one viewport, so those rooms ask
   * for the furniture only.
   */
  hideHeader?: boolean;
}

export function RoomDomSpace({
  roomId,
  roomKey,
  children,
  hideWorkspace = false,
  hideHeader = false,
}: RoomDomSpaceProps) {
  const room = ROOMS[roomId];
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // One frame after mount so the room's entrance reads as an arrival.
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const destinations = useMemo(
    () => room.destinations.filter((d) => d.status !== "pending"),
    [room.destinations],
  );

  return (
    <div
      className={`room-dom-space${mounted ? " is-mounted" : ""}`}
      data-testid={`room-dom-${roomId}`}
      data-room={roomId}
    >
      <div className="room-dom-space__scroll">
        <div className="room-dom-space__inner">
          {/* Room header — the room introduces itself, once. */}
          {!hideHeader && (
            <header className="room-dom-space__head">
              <p className="room-dom-space__eyebrow">
                <Compass size={12} aria-hidden />
                Room {room.number} · {room.access === "restricted" ? "Restricted" : "Public"}
              </p>
              <h1 className="room-dom-space__title">{room.title}</h1>
              <p className="room-dom-space__subtitle">{room.subtitle}</p>
              <p className="room-dom-space__purpose">{room.purpose}</p>
            </header>
          )}

          {/* The room's declared destinations, as furniture. */}
          {destinations.length > 0 && (
            <section
              className="room-dom-space__destinations"
              aria-label={`${room.title} destinations`}
            >
              {destinations.map((dest) => {
                const isExternal = dest.kind === "external" && dest.externalUrl;
                const body = (
                  <>
                    <span className="room-dom-space__dest-label">{dest.label}</span>
                    <span className="room-dom-space__dest-desc">{dest.description}</span>
                    <span className="room-dom-space__dest-cta">
                      {isExternal ? "Open" : "Enter"}
                      <ArrowUpRight size={12} aria-hidden />
                    </span>
                  </>
                );
                return isExternal ? (
                  <a
                    key={dest.id}
                    href={dest.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="room-dom-space__dest"
                  >
                    {body}
                  </a>
                ) : dest.to ? (
                  <Link key={dest.id} to={dest.to} className="room-dom-space__dest">
                    {body}
                  </Link>
                ) : (
                  <div key={dest.id} className="room-dom-space__dest is-static">
                    {body}
                  </div>
                );
              })}
            </section>
          )}

          {children}

          {/* The restored room element workspace. */}
          {!hideWorkspace && (
            <section className="room-dom-space__workspace" aria-label={`${room.title} workspace`}>
              <div className="room-dom-space__workspace-head">
                <span className="room-dom-space__workspace-icon">
                  <Sparkles size={14} aria-hidden />
                </span>
                <div>
                  <h2>Populate this room</h2>
                  <p>
                    Choose which RADAR elements live in {room.title}. Your arrangement is saved for
                    this room.
                  </p>
                </div>
              </div>
              <RoomCustomizerDock roomKey={roomKey} roomLabel={room.title} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * ReaderRoomSpace — the reader hall / reader store.
 * ================================================
 *
 * The reader room is the reading room of the building: the hall where the
 * RADAR archive is read, and the store where it is taken away. It is a DOM
 * space in its own right — shelves, a reading desk, and the store counter —
 * not a redirect to the magazine.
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

export function ReaderRoomSpace() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`reader-room${mounted ? " is-mounted" : ""}`} data-testid="reader-room-space">
      <div className="reader-room__scroll">
        <div className="reader-room__inner">
          <header className="reader-room__head">
            <p className="reader-room__eyebrow">
              <BookOpen size={12} aria-hidden />
              Reader Hall · Reader Store
            </p>
            <h1 className="reader-room__title">The Reading Room</h1>
            <p className="reader-room__lede">
              The hall where the archive is read, and the store where it is taken away. Pull a title
              from the shelf, or sit at the desk and read the current issue.
            </p>
          </header>

          {/* The shelves */}
          <section className="reader-room__shelves" aria-label="Reader shelves">
            {READER_SHELVES.map((shelf, index) => {
              const inner = (
                <>
                  <span className="reader-room__shelf-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="reader-room__shelf-kind">{shelf.kind}</span>
                  <span className="reader-room__shelf-title">{shelf.title}</span>
                  <span className="reader-room__shelf-detail">{shelf.detail}</span>
                  <span className="reader-room__shelf-cta">
                    {shelf.href ? "Read" : "Open"}
                    <ArrowUpRight size={12} aria-hidden />
                  </span>
                </>
              );
              return shelf.href ? (
                <a
                  key={shelf.id}
                  href={shelf.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="reader-room__shelf"
                >
                  {inner}
                </a>
              ) : (
                <Link
                  key={shelf.id}
                  to={shelf.to ?? "/network/magazine"}
                  className="reader-room__shelf"
                >
                  {inner}
                </Link>
              );
            })}
          </section>

          {/* The reading desk */}
          <section className="reader-room__desk" aria-label="Reading desk">
            <div className="reader-room__desk-head">
              <Radio size={14} aria-hidden />
              <span>On the desk</span>
            </div>
            <p className="reader-room__desk-copy">
              The current issue is open. The reader hall keeps the long reads; the reader store
              keeps the collected editions. Both are the same room, entered from the same door.
            </p>
            <div className="reader-room__desk-actions">
              <Link to="/network/magazine" className="reader-room__desk-btn">
                Read the current issue
                <ArrowUpRight size={13} aria-hidden />
              </Link>
              <Link to="/network/articles" className="reader-room__desk-btn is-ghost">
                Browse the archive
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
