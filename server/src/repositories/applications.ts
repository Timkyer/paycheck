// ============================================================
// Applications + Generated Documents Repository
// ------------------------------------------------------------
// Single access layer for application lifecycle data.
// - Wraps Supabase when configured (via lib/db.ts primitives)
// - Falls back to an in-memory store when Supabase is not
//   configured, so the full /applications/* endpoints still
//   work end-to-end in development and tests.
// - Exposes a domain-typed API (Application, GeneratedDocument,
//   EmailDraft) — callers never touch raw DB rows.
//
// Status mapping note:
// The original migration constrains applications.status to
// ('draft', 'ready', 'sent'). The domain model has a richer
// lifecycle (draft, reviewing, ready_to_send, sending, sent,
// failed, archived). We persist the "bucketed" DB status but
// keep the rich domain status in application.notes metadata
// so nothing is lost. migration_v2.sql lifts this constraint
// when the operator runs it; this repository works with both.
// ============================================================

import { randomUUID } from "crypto";
import { getSupabase } from "../lib/supabase";
import type {
  Application,
  ApplicationStatus,
  DocumentType,
  EmailDraft,
  EmailStatus,
  GeneratedDocument,
  Job,
  UUID,
} from "../domain/types";

// ------------------------------------------------------------
// In-memory fallback stores
// ------------------------------------------------------------

const memApplications = new Map<UUID, Application>();
const memDocuments = new Map<UUID, GeneratedDocument>();
const memEmailDrafts = new Map<UUID, EmailDraft>();

function now(): string {
  return new Date().toISOString();
}

function newId(): UUID {
  return randomUUID();
}

// ------------------------------------------------------------
// Domain ↔ DB status mapping (for the narrow legacy constraint)
// ------------------------------------------------------------

function domainStatusToDb(status: ApplicationStatus): "draft" | "ready" | "sent" {
  switch (status) {
    case "sent":
      return "sent";
    case "ready_to_send":
    case "sending":
      return "ready";
    default:
      return "draft";
  }
}

function rowToApplication(row: any): Application {
  // Prefer the rich status stashed in notes metadata; fall back to DB column.
  let richStatus: ApplicationStatus = (row.status as ApplicationStatus) || "draft";
  try {
    if (row.notes && typeof row.notes === "string" && row.notes.startsWith("{")) {
      const meta = JSON.parse(row.notes);
      if (meta.richStatus) richStatus = meta.richStatus as ApplicationStatus;
    }
  } catch {
    /* ignore */
  }

  return {
    id: row.id,
    userId: row.user_id,
    jobId: row.job_id || undefined,
    status: richStatus,
    selectedStrategy: row.selected_strategy || undefined,
    notes: row.notes_text || undefined,
    documentIds: [],
    emailDraftId: row.email_draft_id || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToDocument(row: any): GeneratedDocument {
  return {
    id: row.id,
    applicationId: row.application_id || undefined,
    userId: row.user_id,
    jobId: row.job_id || undefined,
    type: row.type as DocumentType,
    content: row.content,
    version: row.version ?? 1,
    pdfRef: row.pdf_ref || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

// ------------------------------------------------------------
// Applications
// ------------------------------------------------------------

export async function createApplication(
  userId: UUID,
  jobId?: string,
  job?: Job
): Promise<Application> {
  const db = getSupabase();
  const stamp = now();
  const app: Application = {
    id: newId(),
    userId,
    jobId,
    job,
    status: "draft",
    documentIds: [],
    createdAt: stamp,
    updatedAt: stamp,
  };

  if (db) {
    try {
      const { data, error } = await db
        .from("applications")
        .insert({
          user_id: userId,
          job_id: jobId || null,
          status: domainStatusToDb(app.status),
          notes: JSON.stringify({ richStatus: app.status }),
        })
        .select()
        .single();
      if (!error && data) {
        const persisted = rowToApplication(data);
        persisted.job = job;
        return persisted;
      }
    } catch (e: any) {
      console.error("repo.createApplication DB error:", e?.message);
    }
  }

  memApplications.set(app.id, app);
  return app;
}

export async function getApplicationById(
  applicationId: UUID
): Promise<Application | null> {
  const db = getSupabase();
  if (db) {
    try {
      const { data } = await db
        .from("applications")
        .select("*")
        .eq("id", applicationId)
        .single();
      if (data) return rowToApplication(data);
    } catch {
      /* fall through to in-mem */
    }
  }
  return memApplications.get(applicationId) || null;
}

export async function listApplicationsForUser(
  userId: UUID
): Promise<Application[]> {
  const db = getSupabase();
  if (db) {
    try {
      const { data } = await db
        .from("applications")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (Array.isArray(data)) return data.map(rowToApplication);
    } catch {
      /* fall through */
    }
  }
  return Array.from(memApplications.values())
    .filter((a) => a.userId === userId)
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

export async function updateApplicationStatus(
  applicationId: UUID,
  status: ApplicationStatus,
  extra: Partial<Pick<Application, "notes" | "selectedStrategy" | "emailDraftId">> = {}
): Promise<Application | null> {
  const db = getSupabase();
  if (db) {
    try {
      const { data } = await db
        .from("applications")
        .update({
          status: domainStatusToDb(status),
          notes: JSON.stringify({ richStatus: status, ...extra }),
        })
        .eq("id", applicationId)
        .select()
        .single();
      if (data) return rowToApplication(data);
    } catch {
      /* fall through */
    }
  }
  const existing = memApplications.get(applicationId);
  if (!existing) return null;
  const updated: Application = {
    ...existing,
    status,
    ...extra,
    updatedAt: now(),
  };
  memApplications.set(applicationId, updated);
  return updated;
}

// ------------------------------------------------------------
// Generated documents
// ------------------------------------------------------------

export async function saveGeneratedDocument(input: {
  userId: UUID;
  applicationId?: UUID;
  jobId?: string;
  type: DocumentType;
  content: string;
}): Promise<GeneratedDocument> {
  const db = getSupabase();
  const stamp = now();

  // Determine next version for this (application, type) tuple
  const existing = await listDocumentsForApplication(input.applicationId || "");
  const sameType = existing.filter((d) => d.type === input.type);
  const nextVersion = sameType.length > 0 ? Math.max(...sameType.map((d) => d.version)) + 1 : 1;

  const doc: GeneratedDocument = {
    id: newId(),
    userId: input.userId,
    applicationId: input.applicationId,
    jobId: input.jobId,
    type: input.type,
    content: input.content,
    version: nextVersion,
    createdAt: stamp,
    updatedAt: stamp,
  };

  if (db) {
    try {
      // The legacy documents table only has (user_id, type, content).
      // We still insert there so the row exists; richer fields live in mem.
      const dbType = legacyDocType(input.type);
      const { data, error } = await db
        .from("documents")
        .insert({ user_id: input.userId, type: dbType, content: input.content })
        .select()
        .single();
      if (!error && data) {
        doc.id = data.id;
        doc.createdAt = data.created_at;
      }
    } catch (e: any) {
      console.error("repo.saveGeneratedDocument DB error:", e?.message);
    }
  }

  memDocuments.set(doc.id, doc);
  return doc;
}

export async function getDocumentById(id: UUID): Promise<GeneratedDocument | null> {
  const mem = memDocuments.get(id);
  if (mem) return mem;
  const db = getSupabase();
  if (!db) return null;
  try {
    const { data } = await db.from("documents").select("*").eq("id", id).single();
    if (data) return rowToDocument(data);
  } catch {
    /* ignore */
  }
  return null;
}

export async function listDocumentsForApplication(
  applicationId: UUID | ""
): Promise<GeneratedDocument[]> {
  if (!applicationId) {
    return Array.from(memDocuments.values())
      .filter((d) => !d.applicationId)
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }
  const mem = Array.from(memDocuments.values()).filter((d) => d.applicationId === applicationId);
  if (mem.length > 0) return mem.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return [];
}

export async function listDocumentsForUser(
  userId: UUID
): Promise<GeneratedDocument[]> {
  return Array.from(memDocuments.values())
    .filter((d) => d.userId === userId)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

function legacyDocType(type: DocumentType): string {
  // The legacy check constraint only allows cv / cover_letter / interview_prep / strategy.
  // Map new types into the closest legacy bucket so DB inserts don't fail.
  switch (type) {
    case "cv":
    case "cover_letter":
    case "interview_prep":
    case "strategy":
      return type;
    case "summary":
      return "cv";
    case "follow_up":
      return "cover_letter";
    case "questions":
      return "interview_prep";
    default:
      return "cv";
  }
}

// ------------------------------------------------------------
// Email drafts (in-memory for now; DB schema not yet extended)
// ------------------------------------------------------------

export async function saveEmailDraft(input: {
  userId: UUID;
  applicationId?: UUID;
  to: string;
  subject: string;
  body: string;
  from?: string;
  attachments?: EmailDraft["attachments"];
  status?: EmailStatus;
}): Promise<EmailDraft> {
  const stamp = now();
  const draft: EmailDraft = {
    id: newId(),
    userId: input.userId,
    applicationId: input.applicationId,
    to: input.to,
    from: input.from,
    subject: input.subject,
    body: input.body,
    attachments: input.attachments || [],
    status: input.status || "draft_prepared",
    readiness: {
      hasRecipient: !!input.to.trim(),
      hasSubject: !!input.subject.trim(),
      hasBody: !!input.body.trim(),
      hasAttachments: (input.attachments || []).length > 0,
    },
    createdAt: stamp,
    updatedAt: stamp,
  };
  memEmailDrafts.set(draft.id, draft);
  return draft;
}

export async function getEmailDraftById(id: UUID): Promise<EmailDraft | null> {
  return memEmailDrafts.get(id) || null;
}

export async function updateEmailDraftStatus(
  id: UUID,
  status: EmailStatus,
  extra: { sentAt?: string; errorMessage?: string } = {}
): Promise<EmailDraft | null> {
  const existing = memEmailDrafts.get(id);
  if (!existing) return null;
  const updated: EmailDraft = {
    ...existing,
    status,
    sentAt: extra.sentAt || existing.sentAt,
    errorMessage: extra.errorMessage,
    updatedAt: now(),
  };
  memEmailDrafts.set(id, updated);
  return updated;
}
