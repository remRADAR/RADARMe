# Legacy Home Components Archive (For Future Repo Branch Audit)

This directory holds the retired `/` homepage hero components (`FramerHomeFrame.tsx`, `driveHeroImages.ts`, and `legacy-home.css`) removed during the Studio Hallway spatial cleanup.

> Note: This AI Studio workspace did not contain a `.git` repository at build time. When syncing back to `remRADAR/RADARMe` on GitHub, commit this directory to a dedicated audit branch (for example `git checkout -b archive/legacy-home-audit`) and remove it from `main` if desired.

## Routed Components (Moved to Active Rooms)
- `AnnouncementRibbon` (`src/components/home/AnnouncementRibbon.tsx`) -> routed into `/media` (`src/routes/media.tsx`).
- `MusicFirstStage` (`src/components/music/MusicFirstStage.tsx`) -> extracted from `src/routes/index.tsx` and routed into `/radarmusic` (`src/routes/radarmusic.tsx`).

## Next Redesign Target
- The wall image slots in `src/config/hallwayRegistry.ts` (`STUDIO_WALL_FRAMES`) are intentionally isolated as architectural placeholders so they can be redesigned into the Hall of Music Icons in the next build pass.
