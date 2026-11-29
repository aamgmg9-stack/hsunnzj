
import { getStore } from "@netlify/blobs";

function response(message, status) {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export default async function handler(req) {
  if (req.method !== "GET") {
    return response("Method not allowed", 405);
  }

  const code = new URL(req.url).searchParams.get("code");

  if (!code || !/^[A-Za-z0-9_-]{12}$/.test(code)) {
    return response("Invalid short code", 400);
  }

  try {
    const store = getStore("dom-short-links");

    const record = await store.get(code, {
      type: "json",
      consistency: "strong"
    });

    if (!record) {
      return response("Link not found", 404);
    }

    if (
      !Number.isFinite(record.expiresAt) ||
      record.expiresAt <= Date.now()
    ) {
      await store.delete(code);
      return response("Link expired", 410);
    }

    const target = new URL(record.url);

    if (
      target.protocol !== "https:" ||
      target.hostname !== "api.telebotcreator.com"
    ) {
      return response("Invalid destination", 400);
    }

    return new Response(null, {
      status: 302,
      headers: {
        "Location": target.toString(),
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      }
    });

  } catch {
    return response("Service unavailable"
					, 503);
  }
}
