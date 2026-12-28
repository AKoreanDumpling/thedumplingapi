export async function handleGalleryAuth(request, env, url, corsHeaders, helpers) {
  const { getAccessCodes, normalizeFolder, jsonResponse } = helpers;

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body" }, 400, corsHeaders);
  }

  const code = typeof body.code === "string" ? body.code.trim() : "";
  const accessCodes = await getAccessCodes(env);
  const rawFolder = accessCodes[code];

  if (!rawFolder) {
    return jsonResponse({ error: "Invalid access code" }, 401, corsHeaders);
  }

  const folder = normalizeFolder(rawFolder);
  if (!folder || folder === "config/") {
    return jsonResponse({ error: "Invalid album folder" }, 403, corsHeaders);
  }

  const listed = await env.GALLERY_BUCKET.list({ prefix: folder });
  const images = listed.objects
    .filter((obj) => !obj.key.endsWith("/"))
    .map((obj) => ({
      name: obj.key.replace(folder, ""),
      url: `${url.origin}/gallery/image?code=${encodeURIComponent(code)}&key=${encodeURIComponent(obj.key)}`,
    }));

  return jsonResponse({ images }, 200, corsHeaders);
}
