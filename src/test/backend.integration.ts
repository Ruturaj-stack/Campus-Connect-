// Opt-in live integration suite: bun src/test/backend.integration.ts
// Fixtures are explicitly labelled QA, scoped to separate test institutions, and removed.
import { createClient } from "@supabase/supabase-js";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import type { Database } from "@/integrations/supabase/types";

const url = process.env["SUPABASE_URL"];
const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
if (!url || !secret || !key) throw new Error("Live backend test credentials are required");
function client(apiKey: string) {
  return createClient<Database>(url ?? "", apiKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (apiKey.startsWith("sb_") && h.get("Authorization") === `Bearer ${apiKey}`)
          h.delete("Authorization");
        h.set("apikey", apiKey);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
const admin = client(secret);
const anon = client(key);
const tag = crypto.randomUUID();
const users: string[] = [];
const institutions: string[] = [];
const properties: string[] = [];
const posts: string[] = [];
const conversations: string[] = [];
const uploads: { bucket: string; path: string }[] = [];
let passed = 0;
function assert(value: unknown, label: string): asserts value {
  if (!value) throw new Error(`FAILED: ${label}`);
  passed++;
  console.log(`PASS: ${label}`);
}
async function ok<T>(
  operation: PromiseLike<{ data: T; error: { message: string } | null }>,
  label: string,
): Promise<NonNullable<T>> {
  const result = await operation;
  assert(!result.error, label + (result.error ? ` (${result.error.message})` : ""));
  return result.data as NonNullable<T>;
}
async function denied(operation: PromiseLike<{ error: unknown }>, label: string) {
  assert(!!(await operation).error, label);
}
async function invisible(
  operation: PromiseLike<{ data: unknown[] | null; error: unknown }>,
  label: string,
) {
  const result = await operation;
  assert(!!result.error || result.data?.length === 0, label);
}
async function account(role: Database["public"]["Enums"]["app_role"], inst: string, name: string) {
  const email = `campusconnect-qa-${tag}-${users.length}@example.com`;
  const password = `QA-${crypto.randomUUID()}-Aa9`;
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `QA ${name}` },
  });
  if (created.error || !created.data.user) throw new Error("Could not create isolated QA account");
  const id = created.data.user.id;
  users.push(id);
  const c = client(key ?? "");
  const signedIn = await c.auth.signInWithPassword({ email, password });
  assert(!signedIn.error && !!signedIn.data.session, `real password authentication for ${name}`);
  await ok(
    admin.from("user_roles").update({ role }).eq("user_id", id),
    `set isolated ${name} role`,
  );
  await ok(
    admin
      .from("profiles")
      .update({ institution_id: inst, enrollment_number: `QA-${name}`, course: "QA course" })
      .eq("id", id),
    `set ${name} test institution`,
  );
  return { id, c, email, password, name };
}
async function cleanup() {
  if (properties.length)
    await admin.from("properties").update({ status: "pending" }).in("id", properties);
  if (posts.length)
    await admin.from("room_sharing_posts").update({ status: "pending" }).in("id", posts);
  for (const upload of uploads) await admin.storage.from(upload.bucket).remove([upload.path]);
  if (users.length) {
    await admin.from("reports").delete().in("reporter_id", users);
    await admin.from("audit_logs").delete().in("actor_id", users);
    await admin.from("notifications").delete().in("user_id", users);
    await admin.from("blocks").delete().in("blocker_id", users);
    await admin.from("roommate_requests").delete().in("sender_id", users);
    await admin.from("roommate_requests").delete().in("recipient_id", users);
    await admin.from("verification_requests").delete().in("user_id", users);
  }
  if (conversations.length) await admin.from("conversations").delete().in("id", conversations);
  if (properties.length) await admin.from("properties").delete().in("id", properties);
  if (posts.length) await admin.from("room_sharing_posts").delete().in("id", posts);
  for (const id of users) {
    const result = await admin.auth.admin.deleteUser(id);
    if (result.error) throw new Error("QA account cleanup failed");
  }
  if (institutions.length) await admin.from("institutions").delete().in("id", institutions);
}

if (process.argv.includes("--cleanup")) {
  const state = JSON.parse(await readFile("/tmp/browser/backend/state.json", "utf8")) as {
    users: string[];
    institutions: string[];
    properties: string[];
    posts: string[];
    conversations: string[];
    uploads: { bucket: string; path: string }[];
  };
  users.push(...state.users);
  institutions.push(...state.institutions);
  properties.push(...state.properties);
  posts.push(...state.posts);
  conversations.push(...state.conversations);
  uploads.push(...state.uploads);
  await cleanup();
  await rm("/tmp/browser/backend/state.json");
  console.log("QA fixtures and credentials removed.");
  process.exit(0);
}

try {
  const insts = await ok(
    admin
      .from("institutions")
      .insert([{ name: `QA Backend Test ${tag}` }, { name: `QA Other Test ${tag}` }])
      .select("id"),
    "create isolated QA institutions",
  );
  const inst = insts[0]?.id,
    otherInst = insts[1]?.id;
  if (!inst || !otherInst) throw new Error("Missing test institutions");
  institutions.push(inst, otherInst);
  const a = await account("student", inst, "Student A");
  const b = await account("student", inst, "Student B");
  const o = await account("owner", inst, "Owner");
  const m = await account("college_admin", inst, "Moderator");
  const x = await account("student", otherInst, "Outsider");
  await invisible(
    a.c.from("user_roles").update({ role: "super_admin" }).eq("user_id", a.id).select("role"),
    "student cannot elevate role",
  );
  assert(
    (
      await ok(
        a.c.from("user_roles").select("role").eq("user_id", a.id).single(),
        "read server-validated role",
      )
    ).role === "student",
    "role remains student after escalation attempt",
  );
  await denied(
    a.c.rpc("choose_account", { account: "super_admin" }),
    "account chooser rejects administrator role",
  );
  await denied(
    m.c.rpc("choose_account", { account: "student" }),
    "administrator cannot downgrade through chooser",
  );
  await denied(
    a.c.from("profiles").update({ verification_status: "approved" }).eq("id", a.id),
    "student cannot self-verify",
  );
  await invisible(
    a.c.from("profiles").select("*").eq("id", b.id),
    "private peer enrollment is unreadable",
  );
  await invisible(
    x.c.from("profiles").select("*").eq("id", a.id),
    "cross-institution profiles are private",
  );
  await invisible(anon.from("profiles").select("*"), "anonymous profiles are denied");
  await invisible(
    a.c.from("profiles").update({ full_name: "Attack" }).eq("id", b.id).select("id"),
    "student cannot edit peer profile",
  );
  await ok(
    a.c.from("student_profiles").upsert({
      user_id: a.id,
      budget_min: 5000,
      budget_max: 8000,
      preferred_location: "QA Area",
      food: "Vegetarian",
      discoverable: true,
    }),
    "save student preferences",
  );
  await ok(
    b.c.from("student_profiles").upsert({
      user_id: b.id,
      budget_min: 5000,
      budget_max: 8000,
      preferred_location: "QA Area",
      food: "Vegetarian",
      discoverable: true,
    }),
    "save peer preferences",
  );
  await denied(
    a.c.from("student_profiles").upsert({ user_id: b.id, budget_min: 0 }),
    "cannot overwrite peer preferences",
  );
  await denied(
    a.c.from("student_profiles").update({ budget_min: 9000, budget_max: 5000 }).eq("user_id", a.id),
    "database rejects inverted budgets",
  );
  await ok(
    o.c.from("owner_profiles").upsert({ user_id: o.id, business_name: "QA Test Owner" }),
    "save real owner business profile",
  );
  await denied(
    a.c.from("owner_profiles").upsert({ user_id: a.id }),
    "student cannot write owner profile",
  );
  const docPath = `${a.id}/qa-document.pdf`;
  await ok(
    a.c.storage
      .from("verification-documents")
      .upload(docPath, new Blob(["%PDF-1.4 QA test"], { type: "application/pdf" })),
    "upload private verification document",
  );
  uploads.push({ bucket: "verification-documents", path: docPath });
  await denied(
    b.c.storage.from("verification-documents").download(docPath),
    "peer cannot download verification document",
  );
  await denied(
    b.c.rpc("submit_verification", { document: docPath }),
    "peer cannot reference someone else's document",
  );
  const va = await ok(
    a.c.rpc("submit_verification", { document: docPath }),
    "submit current verification with own document",
  );
  const repeated = await ok(
    a.c.rpc("submit_verification", { document: docPath }),
    "reuse pending verification atomically",
  );
  assert(va === repeated, "repeated verification does not duplicate request");
  await denied(
    a.c.rpc("moderate", {
      target_table: "verification_requests",
      target_id: va,
      decision: "approved",
    }),
    "student cannot moderate verification",
  );
  await ok(
    m.c.storage.from("verification-documents").download(docPath),
    "institution moderator can review private document",
  );
  await ok(
    m.c.rpc("moderate", {
      target_table: "verification_requests",
      target_id: va,
      decision: "approved",
    }),
    "moderator approves student verification",
  );
  await ok(
    admin.from("profiles").update({ verification_status: "approved" }).eq("id", b.id),
    "verify isolated peer for discovery test",
  );
  const discover = await ok(a.c.rpc("discover_students"), "discover verified institution peers");
  assert(
    discover.some((p) => p.user_id === b.id) && !discover.some((p) => p.user_id === x.id),
    "discovery includes opted-in same-campus peer only",
  );
  assert(
    !discover.some((p) => "enrollment_number" in p || "email" in p),
    "discovery excludes enrollment and email",
  );
  assert(
    (await ok(o.c.rpc("discover_students"), "owner discovery request")).length === 0,
    "owners cannot discover student profiles",
  );
  await ok(
    a.c.from("reports").insert({
      reporter_id: a.id,
      reported_user_id: b.id,
      reason: "QA test report",
      institution_id: otherInst,
    }),
    "report safe peer target",
  );
  const report = await ok(
    a.c.from("reports").select("id,institution_id").eq("reporter_id", a.id).single(),
    "read own report",
  );
  assert(report.institution_id === inst, "report institution cannot be spoofed");
  await ok(m.c.rpc("resolve_report", { report_id: report.id }), "moderator resolves report");
  await denied(
    x.c.rpc("resolve_report", { report_id: report.id }),
    "outsider cannot resolve report",
  );
  const prop = await ok(
    o.c
      .from("properties")
      .insert({
        owner_id: o.id,
        institution_id: inst,
        name: "QA Backend Test — not a real listing",
        location: "QA Area",
        type: "PG",
        rent: 7000,
      })
      .select("id")
      .single(),
    "owner creates pending property",
  );
  properties.push(prop.id);
  await invisible(
    anon.from("properties").select("id").eq("id", prop.id),
    "pending property hidden from anonymous users",
  );
  await ok(
    o.c.from("properties").select("id").eq("id", prop.id).single(),
    "owner reads pending property",
  );
  await denied(
    o.c.from("properties").update({ status: "approved" }).eq("id", prop.id),
    "owner cannot self-approve",
  );
  await invisible(
    a.c.from("properties").update({ rent: 1 }).eq("id", prop.id).select("id"),
    "student cannot edit owner property",
  );
  const photoPath = `${o.id}/${prop.id}/qa-photo.png`;
  const pixel = Uint8Array.from(
    atob(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8ioAAAAASUVORK5CYII=",
    ),
    (c) => c.charCodeAt(0),
  );
  await ok(
    o.c.storage.from("property-photos").upload(photoPath, pixel, { contentType: "image/png" }),
    "upload real property photo",
  );
  uploads.push({ bucket: "property-photos", path: photoPath });
  await ok(
    o.c.from("property_images").insert({ property_id: prop.id, url: photoPath }),
    "bind owner photo to exact property",
  );
  await denied(
    o.c.from("property_images").insert({ property_id: prop.id, url: `${a.id}/sharing/private` }),
    "reject cross-owner photo reference",
  );
  await denied(
    a.c.storage.from("property-photos").download(photoPath),
    "student cannot read pending owner photo",
  );
  await ok(
    m.c.storage.from("property-photos").download(photoPath),
    "moderator can review pending photo",
  );
  const room = await ok(
    o.c
      .from("rooms")
      .insert({ property_id: prop.id, name: "QA Room", capacity: 2, available_beds: 1, rent: 7000 })
      .select("id")
      .single(),
    "save room inventory",
  );
  await denied(
    o.c.from("rooms").update({ available_beds: 3 }).eq("id", room.id),
    "database rejects beds above room capacity",
  );
  await ok(
    m.c.rpc("moderate", { target_table: "properties", target_id: prop.id, decision: "approved" }),
    "moderator approves property",
  );
  await ok(
    anon.from("properties").select("id,rooms(id),property_images(url)").eq("id", prop.id).single(),
    "approved property and inventory readable publicly",
  );
  await denied(
    o.c.from("property_images").insert({ property_id: prop.id, url: photoPath }),
    "approved photos cannot change without review",
  );
  await invisible(
    o.c.from("property_images").delete().eq("property_id", prop.id).select("id"),
    "approved photos cannot be deleted without review",
  );
  await invisible(
    o.c.from("rooms").delete().eq("id", room.id).select("id"),
    "approved room inventory cannot be deleted without review",
  );
  await o.c.storage.from("property-photos").remove([photoPath]);
  await ok(
    o.c.storage.from("property-photos").download(photoPath),
    "approved photo file survives attempted direct deletion",
  );
  await ok(
    a.c.from("saved_properties").insert({ user_id: a.id, property_id: prop.id }),
    "save approved home",
  );
  await invisible(
    b.c.from("saved_properties").select("*").eq("user_id", a.id),
    "saved homes private to owner",
  );
  await ok(
    a.c.from("saved_properties").delete().eq("user_id", a.id).eq("property_id", prop.id),
    "unsave home",
  );
  const enquiry = await ok(
    a.c
      .from("property_enquiries")
      .insert({ user_id: a.id, property_id: prop.id, message: "QA real enquiry operation" })
      .select("id")
      .single(),
    "send property enquiry",
  );
  await invisible(
    b.c.from("property_enquiries").select("id").eq("id", enquiry.id),
    "peer cannot read private enquiry",
  );
  await denied(
    o.c.from("property_enquiries").update({ user_id: b.id }).eq("id", enquiry.id),
    "owner cannot rewrite enquiry sender",
  );
  await denied(
    a.c.rpc("start_enquiry_chat", { enquiry_id: enquiry.id }),
    "student cannot open owner-only enquiry chat",
  );
  const ownerChat = await ok(
    o.c.rpc("start_enquiry_chat", { enquiry_id: enquiry.id }),
    "owner opens enquiry conversation",
  );
  conversations.push(ownerChat);
  const req = await ok(
    a.c
      .from("roommate_requests")
      .insert({ sender_id: a.id, recipient_id: b.id })
      .select("id")
      .single(),
    "send roommate request",
  );
  await denied(
    a.c.from("roommate_requests").insert({ sender_id: a.id, recipient_id: b.id }),
    "duplicate pending request rejected",
  );
  await invisible(
    x.c.from("roommate_requests").select("id").eq("id", req.id),
    "request hidden from outsiders",
  );
  await denied(
    a.c.rpc("respond_request", { request_id: req.id, decision: "accepted" }),
    "sender cannot accept own request",
  );
  await ok(
    b.c.rpc("respond_request", { request_id: req.id, decision: "accepted" }),
    "recipient accepts request",
  );
  const chats = await ok(a.c.rpc("my_conversations"), "read participant conversation list");
  const chat = chats.find((c) => c.conversation_id !== ownerChat);
  if (!chat) throw new Error("Accepted request did not create conversation");
  conversations.push(chat.conversation_id);
  await ok(
    a.c.from("messages").insert({
      conversation_id: chat.conversation_id,
      sender_id: a.id,
      content: "QA integration message",
    }),
    "participant sends private message",
  );
  const received = await ok(
    b.c.from("messages").select("content").eq("conversation_id", chat.conversation_id),
    "recipient reads private message",
  );
  assert(
    received.some((msg) => msg.content === "QA integration message"),
    "message content reads back exactly",
  );
  await invisible(
    x.c.from("messages").select("*").eq("conversation_id", chat.conversation_id),
    "outsider cannot read messages",
  );
  await denied(
    x.c
      .from("messages")
      .insert({ conversation_id: chat.conversation_id, sender_id: x.id, content: "Attack" }),
    "outsider cannot send into conversation",
  );
  await denied(
    a.c
      .from("conversation_participants")
      .update({ conversation_id: ownerChat })
      .eq("conversation_id", chat.conversation_id)
      .eq("user_id", a.id),
    "membership cannot be moved to another conversation",
  );
  await ok(
    a.c
      .from("conversation_participants")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", chat.conversation_id)
      .eq("user_id", a.id),
    "participant marks conversation read",
  );
  const notes = await ok(
    b.c.from("notifications").select("id,title").eq("user_id", b.id),
    "read own real event notifications",
  );
  const note = notes[0];
  if (!note) throw new Error("Expected notification");
  await denied(
    b.c.from("notifications").update({ title: "Forged notice" }).eq("id", note.id),
    "system notification text cannot be rewritten",
  );
  await ok(
    b.c.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", note.id),
    "mark notification read",
  );
  await invisible(
    a.c.from("notifications").select("*").eq("id", note.id),
    "other user's notifications private",
  );
  await ok(
    b.c.from("blocks").insert({ blocker_id: b.id, blocked_id: a.id }),
    "recipient blocks sender",
  );
  await denied(
    a.c
      .from("messages")
      .insert({ conversation_id: chat.conversation_id, sender_id: a.id, content: "Blocked" }),
    "reverse-direction block stops messages",
  );
  await denied(
    a.c.from("roommate_requests").insert({ sender_id: a.id, recipient_id: b.id }),
    "reverse-direction block stops requests",
  );
  await ok(
    b.c.from("blocks").delete().eq("blocker_id", b.id).eq("blocked_id", a.id),
    "remove own block",
  );
  const shared = await ok(
    a.c
      .from("room_sharing_posts")
      .insert({
        user_id: a.id,
        institution_id: inst,
        location: "QA Shared Room — not a real listing",
        rent: 5000,
        total_rent: 10000,
        capacity: 1,
      })
      .select("id")
      .single(),
    "student submits shared room",
  );
  posts.push(shared.id);
  await denied(
    o.c
      .from("room_sharing_posts")
      .insert({ user_id: o.id, institution_id: inst, location: "QA", rent: 1000 }),
    "owner cannot publish student room post",
  );
  await denied(
    a.c.from("room_sharing_posts").update({ deposit: -1 }).eq("id", shared.id),
    "negative shared-room deposit rejected",
  );
  await ok(
    m.c.rpc("moderate", {
      target_table: "room_sharing_posts",
      target_id: shared.id,
      decision: "approved",
    }),
    "moderator approves shared room",
  );
  await ok(
    a.c.from("room_sharing_posts").update({ status: "closed" }).eq("id", shared.id),
    "student closes own listing",
  );
  await invisible(
    anon.from("room_sharing_posts").select("id").eq("id", shared.id),
    "closed room removed from public discovery",
  );
  await ok(
    a.c.from("profiles").update({ enrollment_number: "QA changed enrollment" }).eq("id", a.id),
    "student updates enrollment",
  );
  const profile = await ok(
    a.c.from("profiles").select("verification_status").eq("id", a.id).single(),
    "read updated verification status",
  );
  assert(profile.verification_status === "pending", "enrollment change resets verification");
  const next = await ok(
    a.c.rpc("submit_verification", { document: docPath }),
    "submit fresh changed-enrollment verification",
  );
  await ok(
    a.c.from("profiles").update({ enrollment_number: "QA changed again" }).eq("id", a.id),
    "change profile after request",
  );
  await denied(
    m.c.rpc("moderate", {
      target_table: "verification_requests",
      target_id: next,
      decision: "approved",
    }),
    "moderator cannot approve stale enrollment request",
  );
  await ok(
    m.c.rpc("suspend_user", { target_user: a.id, suspend: true }),
    "moderator suspends institution student",
  );
  await denied(
    a.c
      .from("messages")
      .insert({ conversation_id: chat.conversation_id, sender_id: a.id, content: "Suspended" }),
    "suspended account cannot send messages",
  );
  await denied(
    x.c.rpc("suspend_user", { target_user: b.id, suspend: true }),
    "outsider cannot suspend institution student",
  );
  await ok(
    m.c.rpc("suspend_user", { target_user: a.id, suspend: false }),
    "moderator restores student",
  );
  await ok(
    m.c.rpc("update_institution", { inst, new_name: `QA Backend Test ${tag}` }),
    "moderator updates institution settings",
  );
  await denied(
    x.c.rpc("update_institution", { inst, new_name: "Attack" }),
    "outsider cannot update institution settings",
  );
  await ok(m.c.rpc("admin_counts"), "real institutional counts");
  await denied(a.c.rpc("admin_counts"), "student cannot read administrator counts");
  await ok(m.c.rpc("remove_listing", { property: prop.id }), "moderator deactivates property");
  await ok(
    o.c.from("properties").update({ status: "pending", rent: 7500 }).eq("id", prop.id),
    "owner resubmits edited property",
  );
  assert(
    (
      await ok(
        o.c.from("properties").select("rent,status").eq("id", prop.id).single(),
        "read owner property edit",
      )
    ).rent === 7500,
    "edited rent persists exactly",
  );
  await ok(
    m.c.from("audit_logs").select("action").eq("institution_id", inst),
    "moderator reads audit trail",
  );
  await invisible(a.c.from("audit_logs").select("*"), "student cannot read private audit trail");
  await denied(
    a.c.from("audit_logs").insert({ action: "Forged audit" }),
    "student cannot forge audit records",
  );
  // Keep only explicitly labelled, pending fixtures for UI verification when requested.
  if (process.argv.includes("--keep")) {
    await mkdir("/tmp/browser/backend", { recursive: true });
    await writeFile(
      "/tmp/browser/backend/state.json",
      JSON.stringify({
        accounts: [a, b, o, m, x].map(({ c: _c, ...rest }) => rest),
        users,
        institutions,
        properties,
        posts,
        conversations,
        uploads,
        tag,
      }),
    );
    console.log("QA fixtures retained for browser verification; cleanup is required.");
  } else await cleanup();
  console.log(`Backend integration: ${passed} assertions passed.`);
} catch (error) {
  await cleanup();
  throw error;
}
