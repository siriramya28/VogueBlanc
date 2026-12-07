import pg from "pg";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const connectionString = process.env.DATABASE_URL;
if (!connectionString || !new URL(connectionString).pathname.endsWith("_test"))
  throw new Error(
    "Set DATABASE_URL to an isolated PostgreSQL database whose name ends in _test. Its public, auth, and storage schemas will be reset.",
  );
const pool = new pg.Pool({ connectionString, max: 30 });
async function asUser(
  user,
  sql,
  params = [],
  role = "authenticated",
  admin = false,
) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(`set local role ${role}`);
    await client.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify({
        sub: user,
        app_metadata: { role: admin ? "admin" : "member" },
      }),
    ]);
    const result = await client.query(sql, params);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
try {
  await pool.query(
    await readFile(new URL("./bootstrap.sql", import.meta.url), "utf8"),
  );
  await pool.query(
    await readFile(
      new URL(
        "../../supabase/migrations/202612070001_initial.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const users = Array.from({ length: 20 }, randomUUID);
  for (const id of users)
    await pool.query("insert into auth.users values($1)", [id]);
  const event = (
    await pool.query(
      "insert into public.events(title,city,venue,category,starts_at,description,dress_code,capacity,published) values('Last seat','Paris','Test hall','Runway',now()+interval '1 day','Test','Test',1,true) returning id",
    )
  ).rows[0].id;
  const attempts = await Promise.allSettled(
    users.map((id) =>
      asUser(id, "select public.reserve_event($1) id", [event]),
    ),
  );
  assert.equal(
    attempts.filter((r) => r.status === "fulfilled").length,
    1,
    "exactly one member wins the last seat",
  );
  assert.equal(
    attempts.filter(
      (r) => r.status === "rejected" && r.reason.message.includes("sold out"),
    ).length,
    19,
  );
  const winnerIndex = attempts.findIndex((r) => r.status === "fulfilled");
  const winner = users[winnerIndex];
  const pass = attempts[winnerIndex].value.rows[0].id;
  const repeat = await Promise.all(
    Array.from({ length: 8 }, () =>
      asUser(winner, "select public.reserve_event($1) id", [event]),
    ),
  );
  repeat.forEach((r) =>
    assert.equal(r.rows[0].id, pass, "retries return the same pass"),
  );
  const stranger = users.find((u) => u !== winner);
  assert.equal(
    (await asUser(stranger, "select * from public.reservations")).rowCount,
    0,
    "reservation privacy",
  );
  await assert.rejects(
    asUser(stranger, "select public.cancel_reservation($1)", [pass]),
    /not found/,
  );
  await asUser(winner, "select public.cancel_reservation($1)", [pass]);
  await asUser(winner, "select public.cancel_reservation($1)", [pass]);
  assert.equal(
    (
      await asUser(
        null,
        "select available from public.get_events() where id=$1",
        [event],
        "anon",
      )
    ).rows[0].available,
    1,
  );
  await asUser(stranger, "select public.reserve_event($1)", [event]);
  await assert.rejects(
    asUser(
      stranger,
      "insert into public.reservations(user_id,event_id) values($1,$2)",
      [stranger, event],
    ),
    /permission denied/,
  );
  await assert.rejects(
    asUser(null, "select public.reserve_event($1)", [event], "anon"),
    /permission denied/,
  );
  await asUser(
    winner,
    "update public.events set capacity=2 where id=$1",
    [event],
    "authenticated",
    true,
  );
  await asUser(winner, "select public.reserve_event($1)", [event]);
  await assert.rejects(
    asUser(
      winner,
      "update public.events set capacity=1 where id=$1",
      [event],
      "authenticated",
      true,
    ),
    /Capacity cannot/,
  );
  assert.equal(
    (
      await asUser(
        stranger,
        "update public.events set title='hacked' where id=$1 returning *",
        [event],
      )
    ).rowCount,
    0,
  );
  const garment = randomUUID();
  const path = `${winner}/${garment}/original.png`;
  await asUser(
    winner,
    "insert into public.garments(id,user_id,name,category,object_path) values($1,$2,'Shirt','Top',$3)",
    [garment, winner, path],
  );
  assert.equal(
    (await asUser(stranger, "select * from public.garments")).rowCount,
    0,
  );
  assert.equal(
    (
      await asUser(
        stranger,
        "update public.garments set name='hacked' where id=$1 returning *",
        [garment],
      )
    ).rowCount,
    0,
  );
  await assert.rejects(
    asUser(winner, "update public.garments set status='ready' where id=$1", [
      garment,
    ]),
    /permission denied/,
  );
  await assert.rejects(
    asUser(
      stranger,
      "insert into public.garments(user_id,name,category,object_path) values($1,'Shirt','Top',$2)",
      [winner, `${winner}/${randomUUID()}/original.png`],
    ),
  );
  await asUser(
    winner,
    "insert into storage.objects(bucket_id,name) values('wardrobe',$1)",
    [path],
  );
  assert.equal(
    (await asUser(stranger, "select * from storage.objects")).rowCount,
    0,
  );
  await assert.rejects(
    asUser(
      stranger,
      "insert into storage.objects(bucket_id,name) values('wardrobe',$1)",
      [path],
    ),
    /row-level security/,
  );
  const claims = await Promise.all([
    asUser(null, "select * from public.claim_garment()", [], "service_role"),
    asUser(null, "select * from public.claim_garment()", [], "service_role"),
  ]);
  assert.equal(
    claims.reduce((sum, r) => sum + r.rowCount, 0),
    1,
    "a queued image is leased to one worker",
  );
  await assert.rejects(
    asUser(winner, "select * from public.claim_garment()"),
    /permission denied/,
  );
  const outfit = randomUUID();
  await asUser(
    winner,
    "insert into public.outfits(id,user_id,title,scene) values($1,$2,'My edit',$3)",
    [outfit, winner, JSON.stringify({ version: 1, items: [] })],
  );
  await asUser(
    winner,
    "update public.outfits set title='Updated' where id=$1",
    [outfit],
  );
  assert.equal(
    (await asUser(stranger, "select * from public.outfits")).rowCount,
    0,
  );
  await asUser(
    winner,
    "insert into public.lookbooks(user_id,title,handle,image_path) values($1,'Public edit','tester',$2)",
    [winner, `${winner}/${randomUUID()}.png`],
  );
  assert.equal(
    (await asUser(null, "select * from public.lookbooks", [], "anon")).rowCount,
    1,
  );
  await pool.query("delete from auth.users where id=$1", [winner]);
  assert.equal(
    (
      await pool.query("select * from public.garments where user_id=$1", [
        winner,
      ])
    ).rowCount,
    0,
  );
  assert.equal(
    (
      await pool.query("select * from public.lookbooks where user_id=$1", [
        winner,
      ])
    ).rowCount,
    0,
  );
  console.log(
    "PASS: 20-way last-seat race, idempotency, cancellation, capacity guard, RLS isolation, storage policies, worker leases, outfit editing, public publishing, and deletion cascades.",
  );
} finally {
  await pool.end();
}
