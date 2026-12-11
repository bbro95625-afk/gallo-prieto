import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://bbro95625-afk.github.io"
]);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") || "";
  const corsHeaders = {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };

  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST" || !allowedOrigins.has(origin)) {
    return Response.json({ error: "Solicitud no permitida." }, { status: 403, headers: corsHeaders });
  }

  let payload: { name?: unknown; rating?: unknown; comment?: unknown };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "El cuerpo de la solicitud debe ser JSON válido." }, { status: 400, headers: corsHeaders });
  }

  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const comment = typeof payload.comment === "string" ? payload.comment.trim() : "";
  const rating = Number(payload.rating);
  if (name.length < 2 || name.length > 60 || comment.length < 10 || comment.length > 800 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json({ error: "Revisa el nombre, la opinión y la calificación." }, { status: 400, headers: corsHeaders });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const salt = Deno.env.get("REVIEW_RATE_LIMIT_SALT");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const projectUrl = Deno.env.get("SUPABASE_URL");
  if (!ip || !salt || !serviceKey || !projectUrl) {
    console.error("Faltan encabezado de red o secretos requeridos para recibir opiniones.");
    return Response.json({ error: "El servicio de opiniones no está configurado." }, { status: 503, headers: corsHeaders });
  }

  const fingerprint = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${ip}:${salt}`)
  );
  const fingerprintHash = Array.from(new Uint8Array(fingerprint), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const serviceClient = createClient(projectUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data: allowed, error: rateLimitError } = await serviceClient.rpc("consume_review_rate_limit", {
    p_fingerprint_hash: fingerprintHash
  });
  if (rateLimitError) {
    console.error("No se pudo comprobar el límite de opiniones:", rateLimitError.message);
    return Response.json({ error: "No pudimos procesar la opinión. Inténtalo más tarde." }, { status: 503, headers: corsHeaders });
  }
  if (!allowed) {
    return Response.json({ error: "Se alcanzó el límite temporal de opiniones. Inténtalo más tarde." }, { status: 429, headers: corsHeaders });
  }

  const { error: insertError } = await serviceClient.from("reviews").insert({
    name,
    rating,
    comment,
    status: "pending"
  });
  if (insertError?.code === "23505") {
    return Response.json({ error: "Ya recibimos una opinión igual de este nombre." }, { status: 409, headers: corsHeaders });
  }
  if (insertError) {
    console.error("No se pudo guardar la opinión:", insertError.message);
    return Response.json({ error: "No se pudo guardar la opinión. Inténtalo más tarde." }, { status: 500, headers: corsHeaders });
  }

  return Response.json(
    { message: "Opinión recibida y pendiente de moderación." },
    { status: 201, headers: corsHeaders }
  );
});
