import { handleGalleryAuth } from "./gallery/auth.js";
import { handleGalleryImage } from "./gallery/image.js";
import { handleGalleryAdmin } from "./gallery/admin.js";

const ALLOWED_ORIGINS = new Set([
  "https://gallery.akoreandumpling.ca",
  "https://admin.gallery.akoreandumpling.ca",
]);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = getCorsHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const helpers = { getAccessCodes, normalizeFolder, jsonResponse };

    if (url.pathname === "/gallery/admin" || url.pathname.startsWith("/gallery/admin/")) {
      if (!isAuthenticatedByAccess(request, ctx)) {
        return jsonResponse({ error: "Unauthorized" }, 401, corsHeaders);
      }
      return handleGalleryAdmin(request, env, url, corsHeaders, helpers);
    }

    if (url.pathname === "/gallery/auth" && request.method === "POST") {
      return handleGalleryAuth(request, env, url, corsHeaders, helpers);
    }

    if (url.pathname === "/gallery/image" && request.method === "GET") {
      return handleGalleryImage(request, env, url, corsHeaders, helpers);
    }

    return jsonResponse({ error: "Not found" }, 404, corsHeaders);
  },
};

function isAuthenticatedByAccess(request, ctx) {
  if (ctx && ctx.access) {
    return true;
  }
  const jwtHeader = request.headers.get("Cf-Access-Jwt-Assertion");
  return Boolean(jwtHeader && jwtHeader.trim().length > 0);
}

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://gallery.mydomain.ca";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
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
  const cleaned = String(folder || "").trim().replace(/^\/+/, "");
  if (!cleaned) return "";
  return cleaned.endsWith("/") ? cleaned : `${cleaned}/`;
}
