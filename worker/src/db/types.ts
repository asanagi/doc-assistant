// worker/src/db/types.ts
export interface WorkspacePayload {
  name: string;
  description: string;
  color: string;
}

export interface WorkspaceRecord {
  id: string;
  userId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  payload: WorkspacePayload;
}

export interface DocumentPayload {
  title: string;
  body: string;
  wordCount: number;
  tags: string[];
}

export interface DocumentRecord {
  id: string;
  userId: string;
  workspaceId: string;
  docType: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  payload: DocumentPayload;
}

export function parseWorkspacePayload(rawJson: string | null | undefined): WorkspacePayload {
  const obj = parseJsonRecord(rawJson);
  return {
    name: asTrimmedString(obj.name, "Untitled Workspace"),
    description: asTrimmedString(obj.description, ""),
    color: asTrimmedString(obj.color, "#38BDF8"),
  };
}

export function parseDocumentPayload(rawJson: string | null | undefined): DocumentPayload {
  const obj = parseJsonRecord(rawJson);
  const body = typeof obj.body === "string" ? obj.body : "";
  const rawTags = Array.isArray(obj.tags) ? obj.tags : [];
  return {
    title: asTrimmedString(obj.title, "Untitled Note"),
    body,
    wordCount: typeof obj.wordCount === "number" && Number.isFinite(obj.wordCount)
      ? Math.max(0, Math.floor(obj.wordCount))
      : countWords(body),
    tags: rawTags.filter((item): item is string => typeof item === "string" && item.trim().length > 0),
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function parseJsonRecord(rawJson: string | null | undefined): Record<string, unknown> {
  if (!rawJson) return {};
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fallback to empty object when payload_json is malformed.
  }
  return {};
}

function asTrimmedString(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}
