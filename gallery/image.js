export async function handleGalleryImage(request, env, url, corsHeaders, helpers) {
  const { getAccessCodes, normalizeFolder } = helpers;

  const code = (url.searchParams.get("code") || "").trim();
  const key = url.searchParams.get("key") || "";
  const accessCodes = await getAccessCodes(env);
  const rawFolder = accessCodes[code];

  if (!rawFolder || !key) {
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  const allowedFolder = normalizeFolder(rawFolder);
  if (!allowedFolder || allowedFolder === "config/" || !key.startsWith(allowedFolder) || key.endsWith("/")) {
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  const object = await env.GALLERY_BUCKET.get(key);
  if (!object) {
    return new Response("Not Found", { status: 404, headers: corsHeaders });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));

  return new Response(object.body, { headers });
}
