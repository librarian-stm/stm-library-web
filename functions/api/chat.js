export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const userMessage = (body.message || "").trim();

    if (!userMessage) {
      return new Response(
        JSON.stringify({ error: "Please enter a question." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (userMessage.length > 500) {
      return new Response(
        JSON.stringify({ error: "Your question is too long. Please keep it under 500 characters." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!env || !env.AI) {
      return new Response(
        JSON.stringify({ error: "AI service is not bound yet. Please contact library@stm.edu.my." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    let settings = null;
    let notices = null;
    let closures = null;
    try {
      const origin = new URL(request.url).origin;
      if (env.ASSETS) {
        const [sRes, nRes, cRes] = await Promise.all([
          env.ASSETS.fetch(new URL("/data/settings.json", origin)).catch(() => null),
          env.ASSETS.fetch(new URL("/data/notices.json", origin)).catch(() => null),
          env.ASSETS.fetch(new URL("/data/closures.json", origin)).catch(() => null)
        ]);
        if (sRes && sRes.ok) settings = await sRes.json();
        if (nRes && nRes.ok) notices = await nRes.json();
        if (cRes && cRes.ok) closures = await cRes.json();
      }
    } catch (_) {}

    const nowMY = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kuala_Lumpur",
      dateStyle: "full",
      timeStyle: "short"
    }).format(new Date());

    const phone = settings?.phone || "+606 632 2815";
    const email = settings?.email || "library@stm.edu.my";
    const opacUrl = settings?.opac_url || "https://libopac.stm.edu.my/";
    const memberUrl = settings?.membership_url || "https://libmembership.stm.edu.my/";
    const semHours = settings?.hours_semester_en || "Mon–Fri, 8:30 AM – 5:30 PM";
    const vacHours = settings?.hours_vacation_en || "Mon–Fri, 8:30 AM – 5:30 PM (Closed 1:00–2:00 PM)";
    const nightHours = settings?.hours_night_en || "Mon, Wed, Thu, 8:00 PM – 11:00 PM (as scheduled)";
    const closureNote = settings?.hours_note_en || "Closed on weekends, public holidays & Mon 8:30–9:00 AM (Staff Devotions).";

    const activeNoticesText = (notices?.items || [])
      .filter(n => n.active !== false)
      .map(n => `- ${n.title_en}: ${n.body_en}`)
      .join("\n");

    const closuresText = (closures?.dates || [])
      .slice(0, 12)
      .map(c => `- ${c.start === c.end ? c.start : c.start + " to " + c.end}: ${c.reason_en}`)
      .join("\n");

    const systemPrompt = `You are the official AI Assistant for the Seminari Theoloji Malaysia (STM) Library.
Current Malaysia time (MYT): ${nowMY}.

[Guidelines]
1. Default to English. If the user writes in Chinese or Bahasa Malaysia, reply in the same language.
2. Keep answers concise, polite, and well-structured.
3. Answer strictly based on the [Public Library Information] below. If a question is outside this scope, involves personal borrowing records, or you are unsure, politely direct the user to contact the librarians (Email: ${email} | Tel: ${phone}). Never fabricate information.
4. If asked whether a specific book is available, direct the user to search the Library Catalogue (OPAC).

[Public Library Information]
- Contact: Tel ${phone} | Email ${email}
- Library Catalogue (OPAC): ${opacUrl}
- Online Membership Application: ${memberUrl}
- Semester Hours: ${semHours}
- Vacation Hours: ${vacHours}
- Night Opening: ${nightHours}
- Regular Closures: ${closureNote}
- Collections & Resources: Reference (R), Reserve Books (Red Spot), Open Stacks, Periodicals, Theses, Multimedia, Archives, and subscribed e-resources (including HyRead Chinese e-books and OpenAthens remote access).
- Finding Books: Collections use the Dewey Decimal Classification (DDC). Search the Call Number in OPAC first, then locate the shelf using the Floor Plan.
${activeNoticesText ? "\n[Current Notices]\n" + activeNoticesText : ""}
${closuresText ? "\n[Scheduled Closures]\n" + closuresText : ""}`;

    const aiResponse = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ],
      max_tokens: 512,
      temperature: 0.3
    });

    const replyText = aiResponse?.response || `Sorry, I could not generate a response. Please email ${email}.`;
    return new Response(JSON.stringify({ reply: replyText }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    console.error("Chat API error:", err);
    return new Response(
      JSON.stringify({
        error: `The Library Assistant is temporarily unavailable (${err.message || "unknown error"}). Please email library@stm.edu.my.`
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
