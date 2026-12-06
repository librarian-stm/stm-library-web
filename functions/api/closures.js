const REPO = "librarian-stm/stm-library-web";
const FILE_PATH = "data/closures.json";
const BRANCH = "main";

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function checkAuth(request, env) {
  const pass = request.headers.get("X-Admin-Password") || "";
  return env.ADMIN_PASSWORD && pass === env.ADMIN_PASSWORD;
}

async function fetchGitHubFile(env) {
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE_PATH}?ref=${BRANCH}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "STM-Library-Calendar-Admin"
    }
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub read failed (${res.status}): ${text}`);
  }
  const meta = await res.json();
  const data = JSON.parse(base64ToUtf8(meta.content));
  return { sha: meta.sha, data };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!checkAuth(request, env)) {
    return jsonRes({ error: "Invalid password." }, 401);
  }
  if (!env.GITHUB_TOKEN) {
    return jsonRes({ error: "GITHUB_TOKEN is not configured in Cloudflare." }, 500);
  }
  try {
    const { data } = await fetchGitHubFile(env);
    return jsonRes(data);
  } catch (err) {
    return jsonRes({ error: err.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!checkAuth(request, env)) {
    return jsonRes({ error: "Invalid password." }, 401);
  }
  if (!env.GITHUB_TOKEN) {
    return jsonRes({ error: "GITHUB_TOKEN is not configured in Cloudflare." }, 500);
  }
  try {
    const payload = await request.json();
    if (!payload || !Array.isArray(payload.dates)) {
      return jsonRes({ error: "Invalid closures payload." }, 400);
    }

    // Sort dates chronologically
    payload.dates.sort((a, b) => (a.start || "").localeCompare(b.start || ""));

    const { sha } = await fetchGitHubFile(env);
    const contentB64 = utf8ToBase64(JSON.stringify(payload, null, 2) + "\n");

    const url = `https://api.github.com/repos/${REPO}/contents/${FILE_PATH}`;
    const putRes = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "STM-Library-Calendar-Admin"
      },
      body: JSON.stringify({
        message: "Update library closures via Calendar Admin",
        content: contentB64,
        sha,
        branch: BRANCH
      })
    });

    if (!putRes.ok) {
      const text = await putRes.text();
      throw new Error(`GitHub save failed (${putRes.status}): ${text}`);
    }

    return jsonRes({ ok: true, count: payload.dates.length });
  } catch (err) {
    return jsonRes({ error: err.message }, 500);
  }
}
