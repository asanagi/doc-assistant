// worker/src/db/queries.ts
import type { Env } from "../index";
import {
  countWords,
  parseDocumentPayload,
  parseWorkspacePayload,
  type DocumentPayload,
  type DocumentRecord,
  type WorkspacePayload,
  type WorkspaceRecord,
} from "./types";

function mapWorkspaceRow(row: WorkspaceRow): WorkspaceRecord {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    payload: parseWorkspacePayload(row.payload_json),
  };
}

function mapDocumentRow(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    workspaceId: row.workspace_id,
    docType: row.doc_type,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    payload: parseDocumentPayload(row.payload_json),
  };
}

export async function listWorkspacesByUser(env: Env, userId: string): Promise<WorkspaceRecord[]> {
  const result = await env.DB.prepare(
    `SELECT id, user_id, status, created_at, updated_at, payload_json
     FROM workspaces
     WHERE user_id = ? AND status = 'active'
     ORDER BY created_at DESC`,
  )
    .bind(userId)
    .all<WorkspaceRow>();
  return (result.results ?? []).map(mapWorkspaceRow);
}

export async function createWorkspace(
  env: Env,
  userId: string,
  input: { name: string; description?: string; color?: string },
): Promise<WorkspaceRecord> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const payload: WorkspacePayload = {
    name: input.name.trim(),
    description: (input.description ?? "").trim(),
    color: (input.color ?? "#38BDF8").trim() || "#38BDF8",
  };
  await env.DB.prepare(
    `INSERT INTO workspaces (id, user_id, status, created_at, updated_at, payload_json)
     VALUES (?, ?, 'active', ?, ?, ?)`,
  )
    .bind(id, userId, now, now, JSON.stringify(payload))
    .run();

  return { id, userId, status: "active", createdAt: now, updatedAt: now, payload };
}

export async function deleteWorkspaceOwned(
  env: Env,
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  const res = await env.DB.prepare(
    "DELETE FROM workspaces WHERE id = ? AND user_id = ?",
  )
    .bind(workspaceId, userId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function listDocumentsByWorkspace(
  env: Env,
  userId: string,
  workspaceId: string,
): Promise<DocumentRecord[]> {
  const result = await env.DB.prepare(
    `SELECT id, user_id, workspace_id, doc_type, status, created_at, updated_at, payload_json
     FROM documents
     WHERE user_id = ? AND workspace_id = ? AND status = 'active'
     ORDER BY updated_at DESC`,
  )
    .bind(userId, workspaceId)
    .all<DocumentRow>();
  return (result.results ?? []).map(mapDocumentRow);
}

export async function createDocumentOwned(
  env: Env,
  userId: string,
  workspaceId: string,
  input: { title: string; body: string; docType?: string; tags?: string[] },
): Promise<DocumentRecord | null> {
  const parent = await env.DB.prepare(
    "SELECT id FROM workspaces WHERE id = ? AND user_id = ? AND status = 'active'",
  )
    .bind(workspaceId, userId)
    .first<{ id: string }>();
  if (!parent) return null;

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const docType = (input.docType ?? "note").trim() || "note";
  const body = input.body;
  const payload: DocumentPayload = {
    title: input.title.trim(),
    body,
    wordCount: countWords(body),
    tags: input.tags ?? [],
  };

  await env.DB.prepare(
    `INSERT INTO documents (id, user_id, workspace_id, doc_type, status, created_at, updated_at, payload_json)
     VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
  )
    .bind(id, userId, workspaceId, docType, now, now, JSON.stringify(payload))
    .run();

  return { id, userId, workspaceId, docType, status: "active", createdAt: now, updatedAt: now, payload };
}

export async function deleteDocumentOwned(
  env: Env,
  userId: string,
  documentId: string,
): Promise<boolean> {
  const res = await env.DB.prepare(
    "DELETE FROM documents WHERE id = ? AND user_id = ?",
  )
    .bind(documentId, userId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

interface WorkspaceRow {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
  payload_json: string;
}

interface DocumentRow {
  id: string;
  user_id: string;
  workspace_id: string;
  doc_type: string;
  status: string;
  created_at: string;
  updated_at: string;
  payload_json: string;
}
