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

    const nowMY = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kuala_Lumpur",
      dateStyle: "full",
      timeStyle: "short"
    }).format(new Date());

    const systemPrompt = `You are the official AI Assistant for the Seminari Theoloji Malaysia (STM) Library.
Current Malaysia time (MYT): ${nowMY}.

[Guidelines]
1. Default to English. If the user writes in Chinese or Bahasa Malaysia, reply in the same language.
2. Keep answers concise, polite, and well-structured.
3. Answer strictly based on the [Public Library Information] below. If a question is outside this scope, involves personal borrowing records, or you are unsure, politely direct the user to contact the librarians (Email: library@stm.edu.my | Tel: +606 632 2815). Never fabricate information.
4. If asked whether a specific book is available, direct the user to search the Library Catalogue (OPAC).

[Public Library Information]
- Contact: Tel +606 632 2815 | Email library@stm.edu.my
- Library Catalogue (OPAC): https://libopac.stm.edu.my/
- Online Membership Application: https://libmembership.stm.edu.my/
- Semester Hours: Mon–Fri, 8:30 AM – 5:30 PM
- Vacation Hours: Mon–Fri, 8:30 AM – 5:30 PM (Closed 1:00 PM – 2:00 PM for lunch)
- Night Opening: Mon, Wed, Thu, 8:00 PM – 11:00 PM (as scheduled during semester)
- Regular Closures: Closed on weekends, Malaysian/Negeri Sembilan public holidays, and Mondays 8:30 AM – 9:00 AM (STM Staff Devotions).
- Collections & Resources: Reference (R), Reserve Books (Red Spot), Open Stacks, Periodicals, Theses, Multimedia, Archives, and subscribed e-resources (including HyRead Chinese e-books and OpenAthens remote access).
- Finding Books: Collections use the Dewey Decimal Classification (DDC). Search the Call Number in OPAC first, then locate the shelf using the Floor Plan.`;

    const aiResponse = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ],
      max_tokens: 512,
      temperature: 0.3
    });

    const replyText = aiResponse?.response || "Sorry, I could not generate a response. Please email library@stm.edu.my.";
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
