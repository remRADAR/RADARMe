/**
 * RADARMe — Intelligence Layer Contract (Phase 0)
 * ===============================================
 *
 * ONE assistant. Not a second chatbot. The existing AIBot is the single
 * intelligence surface; this contract governs how it is mounted into the
 * environment and what it is honestly allowed to claim.
 *
 * Rules encoded here:
 *  - The assistant is reachable from every room.
 *  - It is dismissible and never blocks navigation.
 *  - Its position is user-movable and persisted.
 *  - It never claims a capability that is not wired.
 */

import type { AssistantLayerConfig } from "./types";
import { ASSISTANT_ASSETS } from "./assets";

export const ASSISTANT: AssistantLayerConfig = {
  id: "assistant",
  icon: ASSISTANT_ASSETS["assistant-icon"],
  glowHex: "#22C55E",
  availableInRooms: [
    "hallway",
    "radarmusic",
    "radarstore",
    "radarhub",
    "distribution",
    "motherland",
    "radarroom",
    "reader",
    "exit",
  ],
  dismissible: true,
  movable: true,
  capabilities: [
    {
      id: "cap-navigate",
      label: "Navigate the building",
      status: "foundation",
      note: "Route-aware guidance. Must read the canonical route map, not a hardcoded list.",
    },
    {
      id: "cap-explain",
      label: "Explain a room or destination",
      status: "foundation",
      note: "Answers from the environment registry.",
    },
    {
      id: "cap-submit-help",
      label: "Help with a submission",
      status: "foundation",
      note: "Guidance only. It must not claim a submission was received.",
    },
    {
      id: "cap-account",
      label: "Account and order questions",
      status: "pending",
      note: "Requires a verified account/order backend. Not wired.",
    },
    {
      id: "cap-voice",
      label: "Voice conversation",
      status: "pending",
      note: "No telephony or voice integration exists.",
    },
  ],
};

/** Capabilities that may be presented as working. */
export function liveCapabilities() {
  return ASSISTANT.capabilities.filter((c) => c.status === "live");
}

/** Capabilities that must be labelled as unavailable in the UI. */
export function unavailableCapabilities() {
  return ASSISTANT.capabilities.filter((c) => c.status !== "live");
}
