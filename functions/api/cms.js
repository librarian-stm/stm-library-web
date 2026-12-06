const REPO = "librarian-stm/stm-library-web";
const BRANCH = "main";

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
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

function isSafePath(path) {
  if (!path || typeof path !== "string") return false;
  if (path.includes("..") || path.startsWith("/")) return false;
  return (
    (path.startsWith("data/") && path.endsWith(".json")) ||
    path.startsWith("assets/images/")
  );
}

function ghHeaders(env) {
  return {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "STM-Library-WP-Admin"
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!checkAuth(request, env)) return jsonRes({ error: "Invalid password." }, 401);
  if (!env.GITHUB_TOKEN) return jsonRes({ error: "GITHUB_TOKEN is not configured in Cloudflare." }, 500);

  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "read";
  const path = url.searchParams.get("path") || "";

  try {
    if (action === "list") {
      if (!["data/posts", "data/custom_pages", "assets/images"].includes(path)) {
        return jsonRes({ error: "Invalid list directory." }, 400);
      }
      const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}?ref=${BRANCH}`, {
        headers: ghHeaders(env)
      });
      if (res.status === 404) return jsonRes({ items: [] });
      if (!res.ok) throw new Error(`GitHub list failed (${res.status}): ${await res.text()}`);
      const list = await res.json();
      const files = (Array.isArray(list) ? list : [])
        .filter((f) => f.type === "file" && f.name !== ".gitkeep" && f.name !== "index.json")
        .map((f) => ({ name: f.name, path: f.path, sha: f.sha, size: f.size }));

      if (path === "assets/images") {
        return jsonRes({ items: files });
      }

      const items = [];
      for (const f of files) {
        const fRes = await fetch(`https://api.github.com/repos/${REPO}/contents/${f.path}?ref=${BRANCH}`, {
          headers: ghHeaders(env)
        });
        if (fRes.ok) {
          const meta = await fRes.json();
          try {
            const parsed = JSON.parse(base64ToUtf8(meta.content));
            items.push({ _file: f.name, _path: f.path, _sha: meta.sha, data: parsed });
          } catch (_) {}
        }
      }
      return jsonRes({ items });
    }

    if (!isSafePath(path)) return jsonRes({ error: "Invalid file path." }, 400);
    const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}?ref=${BRANCH}`, {
      headers: ghHeaders(env)
    });
    if (!res.ok) throw new Error(`GitHub read failed (${res.status}): ${await res.text()}`);
    const meta = await res.json();
    const content = path.endsWith(".json") ? JSON.parse(base64ToUtf8(meta.content)) : null;
    return jsonRes({ path: meta.path, sha: meta.sha, data: content });
  } catch (err) {
    return jsonRes({ error: err.message || "CMS request failed." }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!checkAuth(request, env)) return jsonRes({ error: "Invalid password." }, 401);
  if (!env.GITHUB_TOKEN) return jsonRes({ error: "GITHUB_TOKEN is not configured in Cloudflare." }, 500);

  try {
    const body = await request.json();
    const action = body.action || "save";
    const path = body.path || "";
    if (!isSafePath(path)) return jsonRes({ error: "Invalid target path." }, 400);

    // Check existing SHA if any
    let sha = body.sha || null;
    if (!sha) {
      const checkRes = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}?ref=${BRANCH}`, {
        headers: ghHeaders(env)
      });
      if (checkRes.ok) {
        const existing = await checkRes.json();
        sha = existing.sha;
      }
    }

    if (action === "delete") {
      if (!sha) return jsonRes({ error: "File not found to delete." }, 404);
      const delRes = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
        method: "DELETE",
        headers: ghHeaders(env),
        body: JSON.stringify({
          message: body.message || `Delete ${path} via STM WP Admin`,
          sha,
          branch: BRANCH
        })
      });
      if (!delRes.ok) throw new Error(`GitHub delete failed (${delRes.status}): ${await delRes.text()}`);
      return jsonRes({ ok: true });
    }

    if (action === "upload_media") {
      const base64Data = (body.base64 || "").replace(/^data:[^;]+;base64,/, "");
      if (!base64Data) return jsonRes({ error: "Empty image data." }, 400);
      const payload = {
        message: body.message || `Upload media ${path} via STM WP Admin`,
        content: base64Data,
        branch: BRANCH
      };
      if (sha) payload.sha = sha;
      const putRes = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
        method: "PUT",
        headers: ghHeaders(env),
        body: JSON.stringify(payload)
      });
      if (!putRes.ok) throw new Error(`Media upload failed (${putRes.status}): ${await putRes.text()}`);
      return jsonRes({ ok: true, url: "/" + path });
    }

    // Default: save JSON file
    if (!body.data || typeof body.data !== "object") {
      return jsonRes({ error: "Missing JSON data payload." }, 400);
    }
    const contentB64 = utf8ToBase64(JSON.stringify(body.data, null, 2) + "\n");
    const putBody = {
      message: body.message || `Update ${path} via STM WP Admin`,
      content: contentB64,
      branch: BRANCH
    };
    if (sha) putBody.sha = sha;

    const putRes = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
      method: "PUT",
      headers: ghHeaders(env),
      body: JSON.stringify(putBody)
    });
    if (!putRes.ok) throw new Error(`GitHub save failed (${putRes.status}): ${await putRes.text()}`);
    const saved = await putRes.json();
    return jsonRes({ ok: true, sha: saved?.content?.sha || null, path });
  } catch (err) {
    return jsonRes({ error: err.message || "Save failed." }, 500);
  }
}
