const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const text = (body.text || "").trim();
    const targetLang = (body.target || "zh").toLowerCase(); // 'zh' or 'ms'

    if (!text) {
      return new Response(JSON.stringify({ error: "Missing text." }), {
        status: 400,
        headers: CORS_HEADERS
      });
    }

    if (!env || !env.AI) {
      return new Response(JSON.stringify({ error: "AI binding not available." }), {
        status: 500,
        headers: CORS_HEADERS
      });
    }

    const targetDesc =
      targetLang === "ms"
        ? "Bahasa Malaysia (formal, clear, accurate library/academic tone)"
        : "Traditional Chinese (繁體中文, natural library/theological tone for Malaysia/Taiwan readers)";

    const systemPrompt = `You are a professional translator for Seminari Theoloji Malaysia (STM) Library.
Translate the given English text into ${targetDesc}.

Rules:
1. Output ONLY the translated text. Do not include explanations, preambles, or quotation marks around the whole response.
2. Preserve proper names, acronyms, URLs, and library terms accurately: STM, Seminari Theoloji Malaysia, OPAC, Koha, OpenAthens, HyRead, ATLA, DDC, OMF Malaysia, Bahasa Malaysia, Tamil.
3. Keep line breaks and structure intact.`;

    const aiResponse = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: text }
      ],
      max_tokens: 1024,
      temperature: 0.2
    });

    const translated = (aiResponse?.response || "").trim();
    if (!translated) {
      return new Response(JSON.stringify({ error: "Empty translation response." }), {
        status: 500,
        headers: CORS_HEADERS
      });
    }

    return new Response(JSON.stringify({ translation: translated }), {
      headers: CORS_HEADERS
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Translation failed." }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
