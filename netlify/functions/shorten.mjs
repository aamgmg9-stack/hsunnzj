
import { randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";

const STORE = "dom-short-links";
const EXPIRY_SECONDS = 30 * 24 * 60 * 60;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

export default async function handler(req) {
  if (req.method !== "POST") {
    return json({ error: "POST required" }, 405);
  }

  const apiKey = process.env.SHORTENER_API_KEY;

  if (
    !apiKey ||
    req.headers.get("authorization") !== `Bearer ${apiKey}`
  ) {
    return json({ error: "Unauthorized" }, 401);
  }

  let input;

  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (
    typeof input?.url !== "string" ||
    input.url.length > 2048
  ) {
    return json({ error: "Invalid URL" }, 400);
  }

  let target;

  try {
    target = new URL(input.url);
  } catch {
    return json({ error: "Malformed URL" }, 400);
  }

  if (
    target.protocol !== "https:" ||
    target.hostname !== "api.telebotcreator.com" ||
    target.username ||
    target.password ||
    target.hash
  ) {
    return json({ error: "Destination not allowed" }, 400);
  }

  try {
    const store = getStore(STORE);

    for (let attempt = 0; attempt < 3; attempt++) {
      const code = randomBytes(9).toString("base64url");

      const record = {
        url: target.toString(),
        expiresAt: Date.now() + EXPIRY_SECONDS * 1000
      };

      const result = await store.setJSON(code, record, {
        onlyIfNew: true
      });

      if (result.modified) {
        return json({
          success: true,
          short_url: `${new URL(req.url).origin}/s/${code}`,
          expires_in: EXPIRY_SECONDS
        }, 201);
      }
    }

    return json({ error: "Could not allocate short code" }, 503);

  } catch {
    return json({ error: "Storage unavaila
		ble" }, 503);
  }
		  }
