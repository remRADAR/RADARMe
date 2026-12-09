import { createServerFn } from "@tanstack/react-start";

import { queryRadarMatrix, type RadarMatrixQueryResult } from "./radarmatrix.server";

export interface MochiServerReply {
  radarMatrix: RadarMatrixQueryResult;
}

export const askMochiServer = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!data || typeof data !== "object") throw new Error("Missing message");
    const input = (data as { input?: unknown }).input;
    if (typeof input !== "string" || input.trim().length === 0) {
      throw new Error("Message cannot be empty.");
    }
    if (input.length > 2_000) throw new Error("Message is too long.");
    return { input: input.trim() };
  })
  .handler(async ({ data }): Promise<MochiServerReply> => {
    return { radarMatrix: await queryRadarMatrix(data.input) };
  });
