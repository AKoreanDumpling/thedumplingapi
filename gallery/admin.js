export async function handleGalleryAdmin(request, env, url, corsHeaders, helpers) {
  const { jsonResponse, normalizeFolder } = helpers;

  const path = url.pathname.replace(/\/+$/, "");

  if ((path === "/gallery/admin" || path === "/gallery/admin/albums") && request.method === "GET") {
    const obj = await env.GALLERY_BUCKET.get("config/albums.json");
    if (!obj) {
      return jsonResponse({}, 200, corsHeaders);
    }
    const data = await obj.json().catch(() => ({}));
    return jsonResponse(data, 200, corsHeaders);
  }

  if ((path === "/gallery/admin" || path === "/gallery/admin/albums") && request.method === "PUT") {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400, corsHeaders);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Albums config must be a JSON object" }, 400, corsHeaders);
    }

    await env.GALLERY_BUCKET.put("config/albums.json", JSON.stringify(body, null, 2), {
      httpMetadata: { contentType: "application/json" },
    });

    return jsonResponse({ ok: true }, 200, corsHeaders);
  }

  if (path === "/gallery/admin/objects" && request.method === "GET") {
    const listed = await env.GALLERY_BUCKET.list();
    const keys = listed.objects.map((o) => o.key);
    const folders = new Set();

    for (const key of keys) {
      if (key.startsWith("config/")) continue;
      const slashIdx = key.indexOf("/");
      if (slashIdx > 0) {
        folders.add(key.slice(0, slashIdx + 1));
      }
    }

    return jsonResponse({ keys, folders: Array.from(folders).sort() }, 200, corsHeaders);
  }

  // POST /gallery/admin/folder -> create folder placeholder
  if (path === "/gallery/admin/folder" && request.method === "POST") {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400, corsHeaders);
    }

    const folder = normalizeFolder(body.folder);
    if (!folder || folder === "config/") {
      return jsonResponse({ error: "Invalid folder name" }, 400, corsHeaders);
    }

    await env.GALLERY_BUCKET.put(`${folder}.keep`, "");
    return jsonResponse({ ok: true, folder }, 200, corsHeaders);
  }

  if (path === "/gallery/admin/folder" && request.method === "DELETE") {
    const prefix = normalizeFolder(url.searchParams.get("prefix") || "");
    if (!prefix || prefix === "config/") {
      return jsonResponse({ error: "Invalid folder prefix" }, 400, corsHeaders);
    }

    const listed = await env.GALLERY_BUCKET.list({ prefix });
    for (const obj of listed.objects) {
      await env.GALLERY_BUCKET.delete(obj.key);
    }

    return jsonResponse({ ok: true, deleted: listed.objects.length }, 200, corsHeaders);
  }

  if (path === "/gallery/admin/upload" && request.method === "POST") {
    const form = await request.formData();
    const folder = normalizeFolder(form.get("folder") || "");
    const file = form.get("file");

    if (!file || typeof file.name !== "string") {
      return jsonResponse({ error: "Missing file" }, 400, corsHeaders);
    }

    if (folder === "config/") {
      return jsonResponse({ error: "Cannot upload to config/" }, 400, corsHeaders);
    }

    const safeName = file.name.replace(/^\/+/, "");
    const key = `${folder}${safeName}`;

    await env.GALLERY_BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type || "application/octet-stream" },
    });

    return jsonResponse({ ok: true, key }, 200, corsHeaders);
  }

  return jsonResponse({ error: "Not found" }, 404, corsHeaders);
}
