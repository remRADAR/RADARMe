import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Heart,
  MessageCircle,
  Play,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";

/**
 * MotherlandLakeside — the open space of MotherLand.
 * ==================================================
 *
 * MotherLand is not a dashboard; it is a place. The room opens onto a tropical
 * lagoon at dusk: sky, low sun, ridgeline, forest canopy, water, reeds. The
 * build is the room itself — you arrive outside, by the water, and the ways
 * into the community are the way you'd walk around a real clearing.
 *
 * The scene is built entirely from layered gradients and radial canopy shapes,
 * so it costs no image payload and stays sharp at any viewport. It respects
 * `prefers-reduced-motion` for the water shimmer.
 */

const STREAM = [
  {
    kind: "Listening room",
    title: "Soft launch: songs for the water",
    author: "Isla Moreno",
    detail: "Songwriter · Madrid",
    to: "/motherland/events" as const,
    accent: "linear-gradient(135deg, #e7b99e 0%, #b76d66 100%)",
    icon: Play,
  },
  {
    kind: "Mentorship",
    title: "Make room for the work",
    author: "Amara Okonkwo",
    detail: "Producer · Lagos",
    to: "/motherland/mentorship" as const,
    accent: "linear-gradient(135deg, #c2d6c3 0%, #719e88 100%)",
    icon: Sparkles,
  },
  {
    kind: "Community note",
    title: "What are you making this season?",
    author: "MOTHERLand circle",
    detail: "184 women are sharing today",
    to: "/motherland/feed" as const,
    accent: "linear-gradient(135deg, #e8d8a9 0%, #bd9b56 100%)",
    icon: MessageCircle,
  },
];

const PERKS = [
  { label: "Creative feed", to: "/motherland/feed" as const },
  { label: "Mentorship", to: "/motherland/mentorship" as const },
  { label: "Learning centre", to: "/motherland/learning" as const },
  { label: "Events by the water", to: "/motherland/events" as const },
];

export function MotherlandLakeside() {
  return (
    <section className="motherland-outside" data-testid="motherland-outside-view">
      {/* The place itself — pure CSS scenery, no image download. */}
      <div className="motherland-lakeside" aria-hidden="true">
        <div className="motherland-sky" />
        <div className="motherland-sun" />
        <div className="motherland-hills" />
        <div className="motherland-forest" />
        <div className="motherland-water" />
        <div className="motherland-ripples" />
        <div className="motherland-reed motherland-reed--left" />
        <div className="motherland-reed motherland-reed--right" />
        <div className="motherland-haze" />
      </div>

      <div className="motherland-outside__inner">
        <header className="motherland-outside__bar">
          <Link to="/" className="motherland-outside__brand">
            <Compass size={15} aria-hidden />
            MOTHERLand
          </Link>
          <div className="motherland-outside__bar-actions">
            <Link to="/auth/login" className="motherland-outside__login">
              Log in
            </Link>
            <Link to="/auth/register" className="motherland-outside__enter">
              Enter the circle
              <ArrowUpRight size={14} aria-hidden />
            </Link>
          </div>
        </header>

        <div className="motherland-outside__stage">
          <div className="motherland-outside__hero">
            <p className="motherland-outside__eyebrow">
              <Waves size={14} aria-hidden />
              outside the noise
            </p>
            <h1 className="motherland-outside__headline">Come as you are.</h1>
            <p className="motherland-outside__lede">
              MOTHERLand is a slower place to find your people, gather new ideas, and make the next
              thing. Step out to the lake, then follow the signal that feels like yours.
            </p>
            <div className="motherland-outside__perks">
              {PERKS.map((perk) => (
                <Link key={perk.to} to={perk.to} className="motherland-outside__perk">
                  {perk.label}
                  <ArrowRight size={13} aria-hidden />
                </Link>
              ))}
            </div>
          </div>

          <aside className="motherland-outside__stream" aria-label="The stream">
            <div className="motherland-outside__stream-head">
              <div>
                <p className="motherland-outside__stream-eyebrow">The stream</p>
                <p className="motherland-outside__stream-title">Signals from the sisterhood</p>
              </div>
              <span className="motherland-outside__live">
                <span className="motherland-outside__live-dot" />
                Live
              </span>
            </div>

            <div className="motherland-outside__stream-list">
              {STREAM.map((item) => (
                <Link key={item.title} to={item.to} className="motherland-outside__note">
                  <span
                    className="motherland-outside__note-thumb"
                    style={{ background: item.accent }}
                  >
                    <item.icon size={19} aria-hidden />
                  </span>
                  <span className="motherland-outside__note-body">
                    <span className="motherland-outside__note-kind">{item.kind}</span>
                    <span className="motherland-outside__note-title">{item.title}</span>
                    <span className="motherland-outside__note-meta">
                      {item.author} · {item.detail}
                    </span>
                  </span>
                </Link>
              ))}
            </div>

            <Link to="/motherland/feed" className="motherland-outside__stream-more">
              Open the full stream
              <ArrowRight size={14} aria-hidden />
            </Link>
          </aside>
        </div>

        <footer className="motherland-outside__foot">
          <span>
            <Users size={14} aria-hidden /> 2,418 women creating this week
          </span>
          <span>
            <Heart size={13} aria-hidden /> a portal for generous ambition
          </span>
          <Link to="/motherland/discovery">
            Find your people
            <ArrowRight size={12} aria-hidden />
          </Link>
        </footer>
      </div>
    </section>
  );
}

export default MotherlandLakeside;
