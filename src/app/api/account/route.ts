import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
export const runtime = "nodejs";
async function removeFolder(
  admin: SupabaseClient,
  bucket: string,
  prefix: string,
): Promise<void> {
  // Delete a page before listing again, avoiding skipped entries as the list shrinks.
  for (;;) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: 100 });
    if (error) throw error;
    if (!data?.length) return;
    const files: string[] = [];
    for (const entry of data) {
      const path = `${prefix}/${entry.name}`;
      if (!entry.id) await removeFolder(admin, bucket, path);
      else files.push(path);
    }
    if (files.length) {
      const result = await admin.storage.from(bucket).remove(files);
      if (result.error) throw result.error;
    }
  }
}
export async function DELETE(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    return NextResponse.json(
      {
        error:
          "Account deletion requires the server service-role key. Contact the installation administrator.",
      },
      { status: 503 },
    );
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (!token)
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user)
    return NextResponse.json(
      { error: "Your session expired. Sign in again." },
      { status: 401 },
    );
  try {
    // Invalidate queued jobs first; a worker checks that its row still exists before retaining outputs.
    const deletion = await admin
      .from("garments")
      .delete()
      .eq("user_id", data.user.id);
    if (deletion.error) throw deletion.error;
    await removeFolder(admin, "wardrobe", data.user.id);
    await removeFolder(admin, "lookbooks", data.user.id);
    const result = await admin.auth.admin.deleteUser(data.user.id);
    if (result.error) throw result.error;
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      {
        error:
          "Deletion could not finish. Some data may already be removed. Please retry or contact the installation administrator.",
      },
      { status: 500 },
    );
  }
}
