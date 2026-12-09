export interface RadarMatrixRouteAssignment {
  agentId?: string;
  name?: string;
  role?: string;
  category?: string;
  reason?: string;
}

export interface RadarMatrixContext {
  workspaceId: string;
  workspaceName?: string;
  storage?: string;
  runtime?: string;
  agents?: RadarMatrixRouteAssignment[];
  connected: boolean;
}

export interface RadarMatrixQueryResult {
  connected: boolean;
  context?: RadarMatrixContext;
  route?: {
    summary?: string;
    assignments?: RadarMatrixRouteAssignment[];
    clarifyingQuestions?: string[];
  };
  error?: "not-configured" | "unavailable" | "invalid-response";
}

type JsonRecord = Record<string, unknown>;

function configuredBaseUrl(): string | null {
  const value = process.env.RADARMATRIX_BASE_URL?.trim();
  if (!value) return null;
  return value.replace(/\/+$/, "");
}

function requestHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    accept: "application/json",
    "content-type": "application/json",
  };
  const token = process.env.RADARMATRIX_API_TOKEN?.trim();
  const callerId = process.env.RADARMATRIX_CALLER_ID?.trim();
  if (token) headers.authorization = `Bearer ${token}`;
  if (callerId) headers["x-radarmatrix-caller-id"] = callerId;
  return headers;
}

async function readJson(response: Response): Promise<JsonRecord | null> {
  if (!response.ok) return null;
  const value: unknown = await response.json();
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

async function getJson(path: string): Promise<JsonRecord | null> {
  const baseUrl = configuredBaseUrl();
  if (!baseUrl) return null;

  const response = await fetch(`${baseUrl}${path}`, {
    method: "GET",
    headers: requestHeaders(),
    signal: AbortSignal.timeout(4_000),
  });
  return readJson(response);
}

async function postJson(path: string, body: JsonRecord): Promise<JsonRecord | null> {
  const baseUrl = configuredBaseUrl();
  if (!baseUrl) return null;

  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: requestHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(4_000),
  });
  return readJson(response);
}

function configuredWorkspaceId(): string {
  return process.env.RADARMATRIX_WORKSPACE_ID?.trim() || "w_dev";
}

function contextFromResponse(payload: JsonRecord): RadarMatrixContext {
  const data = payload.data && typeof payload.data === "object" ? (payload.data as JsonRecord) : {};
  const workspace =
    data.workspace && typeof data.workspace === "object" ? (data.workspace as JsonRecord) : {};
  return {
    workspaceId: String(data.workspace_id || workspace.id || configuredWorkspaceId()),
    workspaceName: typeof workspace.name === "string" ? workspace.name : undefined,
    storage: typeof data.storage === "string" ? data.storage : undefined,
    runtime: typeof data.runtime === "string" ? data.runtime : undefined,
    connected: payload.success === true,
  };
}

function routeFromResponse(payload: JsonRecord): RadarMatrixQueryResult["route"] {
  const data = payload.data && typeof payload.data === "object" ? (payload.data as JsonRecord) : {};
  const rawAssignments = Array.isArray(data.assignments) ? data.assignments : [];
  return {
    summary: typeof data.summary === "string" ? data.summary : undefined,
    assignments: rawAssignments.filter((item): item is RadarMatrixRouteAssignment =>
      Boolean(item && typeof item === "object"),
    ),
    clarifyingQuestions: Array.isArray(data.clarifyingQuestions)
      ? data.clarifyingQuestions.filter((item): item is string => typeof item === "string")
      : undefined,
  };
}

export async function queryRadarMatrix(input: string): Promise<RadarMatrixQueryResult> {
  if (!configuredBaseUrl()) return { connected: false, error: "not-configured" };

  try {
    const contextPayload = await getJson("/api/workspace");
    if (!contextPayload) return { connected: false, error: "unavailable" };

    const context = contextFromResponse(contextPayload);
    const routePayload = await postJson("/api/task-routing/plan", {
      goal: input,
      category: "auto",
    });

    return {
      connected: context.connected,
      context,
      route: routePayload ? routeFromResponse(routePayload) : undefined,
      error: routePayload ? undefined : "invalid-response",
    };
  } catch {
    return { connected: false, error: "unavailable" };
  }
}
