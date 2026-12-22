import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMIN_PASSWORD = "123";
const TABLE_URL = `${SUPABASE_URL}/rest/v1/teacher_templates`;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json"
};
function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
async function db(path = "", init: RequestInit = {}) {
  return await fetch(TABLE_URL + path, {
    ...init,
    headers: {
      "apikey": SERVICE_KEY,
      "Authorization": "Bearer " + SERVICE_KEY,
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method === "GET") {
    const res = await db("?select=id,name,phone,telegram,messenger,whatsapp,notes,locked,sort_order,created_at,updated_at&order=sort_order.asc,name.asc");
    return new Response(await res.text(), { status: res.status, headers: cors });
  }
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  let input: any;
  try { input = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }
  if (typeof input.password !== "string" || input.password !== ADMIN_PASSWORD) {
    return reply({ error: "كلمة السر غير صحيحة." }, 401);
  }
  const action = input.action;
  if (action === "verify") return reply({ ok: true });
  if (action === "add") {
    const row = input.row || {};
    if (!String(row.name || "").trim()) return reply({ error: "اسم المعلمة مطلوب." }, 400);
    const maxRes = await db("?select=sort_order&order=sort_order.desc&limit=1");
    if (!maxRes.ok) return reply({ error: "تعذر تحديد ترتيب القالب." }, 502);
    const maxRows = await maxRes.json();
    const sort_order = Array.isArray(maxRows) && maxRows.length ? Number(maxRows[0].sort_order || 0) + 1 : 1;
    const res = await db("", { method: "POST", headers: { "Prefer": "return=representation" }, body: JSON.stringify({
      name: String(row.name).trim(), phone: row.phone || null, telegram: row.telegram || null,
      messenger: row.messenger || null, whatsapp: row.whatsapp || null, notes: row.notes || null,
      locked: !!row.locked, sort_order
    })});
    return new Response(await res.text(), { status: res.status, headers: cors });
  }
  if (action === "update") {
    const row = input.row || {};
    if (!row.id || !String(row.name || "").trim()) return reply({ error: "بيانات القالب غير مكتملة." }, 400);
    const res = await db("?id=eq." + encodeURIComponent(String(row.id)), {
      method: "PATCH", headers: { "Prefer": "return=representation" },
      body: JSON.stringify({
        name: String(row.name).trim(), phone: row.phone || null, telegram: row.telegram || null,
        messenger: row.messenger || null, whatsapp: row.whatsapp || null, notes: row.notes || null
      })
    });
    return new Response(await res.text(), { status: res.status, headers: cors });
  }
  if (action === "delete") {
    if (!input.id) return reply({ error: "معرّف القالب مفقود." }, 400);
    const res = await db("?id=eq." + encodeURIComponent(String(input.id)), { method: "DELETE", headers: { "Prefer": "return=representation" } });
    return new Response(await res.text(), { status: res.status, headers: cors });
  }
  return reply({ error: "Unknown action" }, 400);
});