/**
 * Database service — all Supabase operations.
 * Every function is safe to call without Supabase configured (returns null/empty).
 */

import { getSupabase } from "./supabase";

// ============================================================
// USERS
// ============================================================

export async function findOrCreateUser(email: string, firstName?: string, lastName?: string) {
  const db = getSupabase();
  if (!db) return null;

  // Try to find existing user
  const { data: existing } = await db
    .from("users")
    .select("*")
    .eq("email", email)
    .single();

  if (existing) return existing;

  // Create new user
  const { data, error } = await db
    .from("users")
    .insert({ email, first_name: firstName, last_name: lastName })
    .select()
    .single();

  if (error) { console.error("DB: createUser error:", error.message); return null; }
  return data;
}

// ============================================================
// PROFILES
// ============================================================

export async function getProfile(userId: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data } = await db
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .single();

  return data;
}

export async function upsertProfile(userId: string, updates: Record<string, any>) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("profiles")
    .upsert({ user_id: userId, ...updates }, { onConflict: "user_id" })
    .select()
    .single();

  if (error) { console.error("DB: upsertProfile error:", error.message); return null; }
  return data;
}

// ============================================================
// CONVERSATIONS
// ============================================================

export async function createConversation(userId: string, title?: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("conversations")
    .insert({ user_id: userId, title: title || "Neues Gespräch" })
    .select()
    .single();

  if (error) { console.error("DB: createConversation error:", error.message); return null; }
  return data;
}

export async function getConversations(userId: string) {
  const db = getSupabase();
  if (!db) return [];

  const { data } = await db
    .from("conversations")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(20);

  return data || [];
}

export async function updateConversationTitle(conversationId: string, title: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data } = await db
    .from("conversations")
    .update({ title })
    .eq("id", conversationId)
    .select()
    .single();

  return data;
}

// ============================================================
// MESSAGES
// ============================================================

export async function addMessage(conversationId: string, role: string, content: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("messages")
    .insert({ conversation_id: conversationId, role, content })
    .select()
    .single();

  if (error) { console.error("DB: addMessage error:", error.message); return null; }

  // Touch conversation updated_at
  await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);

  return data;
}

export async function getMessages(conversationId: string) {
  const db = getSupabase();
  if (!db) return [];

  const { data } = await db
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  return data || [];
}

// ============================================================
// JOBS
// ============================================================

export async function saveJob(job: { title: string; company?: string; location?: string; description?: string; salary?: string; url?: string; source?: string }) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("jobs")
    .insert(job)
    .select()
    .single();

  if (error) { console.error("DB: saveJob error:", error.message); return null; }
  return data;
}

// ============================================================
// JOB MATCHES
// ============================================================

export async function saveJobMatch(userId: string, jobId: string, fitScore: number, why?: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("job_matches")
    .insert({ user_id: userId, job_id: jobId, fit_score: fitScore, why })
    .select()
    .single();

  if (error) { console.error("DB: saveJobMatch error:", error.message); return null; }
  return data;
}

export async function getJobMatches(userId: string) {
  const db = getSupabase();
  if (!db) return [];

  const { data } = await db
    .from("job_matches")
    .select("*, jobs(*)")
    .eq("user_id", userId)
    .order("fit_score", { ascending: false })
    .limit(10);

  return data || [];
}

// ============================================================
// APPLICATIONS
// ============================================================

export async function createApplication(userId: string, jobId?: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("applications")
    .insert({ user_id: userId, job_id: jobId || null })
    .select()
    .single();

  if (error) { console.error("DB: createApplication error:", error.message); return null; }
  return data;
}

export async function updateApplication(applicationId: string, updates: Record<string, any>) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("applications")
    .update(updates)
    .eq("id", applicationId)
    .select()
    .single();

  if (error) { console.error("DB: updateApplication error:", error.message); return null; }
  return data;
}

// ============================================================
// DOCUMENTS
// ============================================================

export async function saveDocument(userId: string, type: string, content: string) {
  const db = getSupabase();
  if (!db) return null;

  const { data, error } = await db
    .from("documents")
    .insert({ user_id: userId, type, content })
    .select()
    .single();

  if (error) { console.error("DB: saveDocument error:", error.message); return null; }
  return data;
}
