import { handleGalleryAuth } from "./gallery/auth.js";
import { handleGalleryImage } from "./gallery/image.js";

const ALLOWED_ORIGIN = "https://gallery.akoreandumpling.ca";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = getCorsHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const helpers = { getAccessCodes, normalizeFolder, jsonResponse };

    if (url.pathname === "/gallery/auth" && request.method === "POST") {
      return handleGalleryAuth(request, env, url, corsHeaders, helpers);
    }

    if (url.pathname === "/gallery/image" && request.method === "GET") {
      return handleGalleryImage(request, env, url, corsHeaders, helpers);
    }

    return jsonResponse({ error: "Not found" }, 404, corsHeaders);
  },
};

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin");
  const allowOrigin = origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function jsonResponse(payload, status, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...extraHeaders,
      "Content-Type": "application/json",
    },
  });
}

async function getAccessCodes(env) {
  if (!env.GALLERY_BUCKET) return {};

  const file = await env.GALLERY_BUCKET.get("config/albums.json");
  if (!file) return {};

  try {
    const parsed = await file.json();
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeFolder(folder) {
  const cleaned = String(folder).trim().replace(/^\/+/, "");
  if (!cleaned) return "";
  return cleaned.endsWith("/") ? cleaned : `${cleaned}/`;
}
