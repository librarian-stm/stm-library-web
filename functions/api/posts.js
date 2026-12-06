const REPO = "librarian-stm/stm-library-web";
const BRANCH = "main";

export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    // 1. Try GitHub API first so newly added posts in Pages CMS appear immediately without manual index edits
    const ghHeaders = { Accept: "application/vnd.github+json", "User-Agent": "STM-Library-Posts" };
    if (env && env.GITHUB_TOKEN) ghHeaders.Authorization = `Bearer ${env.GITHUB_TOKEN}`;

    const listRes = await fetch(`https://api.github.com/repos/${REPO}/contents/data/posts?ref=${BRANCH}`, { headers: ghHeaders });
    if (listRes.ok) {
      const entries = await listRes.json();
      const jsonFiles = (Array.isArray(entries) ? entries : [])
        .filter(e => e.type === "file" && e.name.endsWith(".json") && e.name !== "index.json")
        .map(e => e.name)
        .sort()
        .reverse();

      const origin = new URL(request.url).origin;
      const posts = [];
      for (const fname of jsonFiles) {
        let item = null;
        if (env && env.ASSETS) {
          const assetRes = await env.ASSETS.fetch(new URL(`/data/posts/${fname}`, origin)).catch(() => null);
          if (assetRes && assetRes.ok) item = await assetRes.json();
        }
        if (!item) {
          const rawRes = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/data/posts/${fname}`);
          if (rawRes.ok) item = await rawRes.json();
        }
        if (item && item.published !== false) {
          posts.push({ ...item, _file: fname });
        }
      }
      return new Response(JSON.stringify({ items: posts }), { headers: { "Content-Type": "application/json" } });
    }

    // 2. Fallback to static data/posts/index.json
    const origin = new URL(request.url).origin;
    if (env && env.ASSETS) {
      const idxRes = await env.ASSETS.fetch(new URL("/data/posts/index.json", origin)).catch(() => null);
      if (idxRes && idxRes.ok) {
        const idx = await idxRes.json();
        const posts = [];
        for (const fname of (idx.files || [])) {
          const pRes = await env.ASSETS.fetch(new URL(`/data/posts/${fname}`, origin)).catch(() => null);
          if (pRes && pRes.ok) {
            const item = await pRes.json();
            if (item && item.published !== false) posts.push({ ...item, _file: fname });
          }
        }
        return new Response(JSON.stringify({ items: posts }), { headers: { "Content-Type": "application/json" } });
      }
    }

    return new Response(JSON.stringify({ items: [] }), { headers: { "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ items: [], error: err.message }), { headers: { "Content-Type": "application/json" } });
  }
}
