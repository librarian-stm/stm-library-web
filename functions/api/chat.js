export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const userMessage = (body.message || "").trim();

    if (!userMessage) {
      return new Response(JSON.stringify({ error: "請輸入問題 / Please enter a question." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (userMessage.length > 500) {
      return new Response(JSON.stringify({ error: "問題過長，請精簡在 500 字以內。" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const nowMY = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kuala_Lumpur",
      dateStyle: "full",
      timeStyle: "short"
    }).format(new Date());

    const systemPrompt = `你是馬來西亞神學院圖書館（Seminari Theoloji Malaysia Library, STM Library）的官方 AI 小助手。
目前馬來西亞時間為：${nowMY}。

【回答原則】
1. 請使用與提問者相同的語言回答（支援中文、英文、馬來文）。
2. 回答簡潔、友善、有條理。
3. 嚴格只依據下方【圖書館公開資訊】回答。若問題超出範圍、涉及個人借閱紀錄、或你不確定答案，請禮貌引導讀者聯繫館員（Email: library@stm.edu.my / 電話: +606 632 2815），絕對不可自行編造。
4. 若讀者詢問特定書籍有沒有館藏，請引導他們直接前往館藏目錄（OPAC）查詢，不要猜測館藏狀態。

【圖書館公開資訊】
- 聯絡方式：電話 +606 632 2815｜電郵 library@stm.edu.my
- 館藏目錄檢索（OPAC）：https://libopac.stm.edu.my/
- 線上入會申請（Membership）：https://libmembership.stm.edu.my/
- 學期開放時間（Semester）：週一至週五 8:30 AM – 5:30 PM
- 假期開放時間（Vacation）：週一至週五 8:30 AM – 5:30 PM（午休 1:00 PM – 2:00 PM 閉館）
- 夜間開放時間（Night Opening）：依學期公告為準，通常為 8:00 PM – 11:00 PM（2026 第二學期為週一、三、四）
- 固定休館：每週六、週日及馬來西亞／森美蘭州公共假期閉館；每週一 8:30 AM – 9:00 AM 為同工靈修祈禱時間，暫停開放。
- 館藏與資源：提供參考書（Reference）、紅點保留書（Red Spot）、開架書庫（Open Stacks）、期刊、學位論文、視聽與檔案館藏，以及訂閱電子資料庫（含 HyRead 中文電子書與 OpenAthens 遠端登入）。
- 找書方式：館藏採用杜威十進位分類法（DDC），可先在 OPAC 查詢索書號（Call Number）後再依樓層平面圖尋書。`;

    const aiResponse = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ],
      max_tokens: 512,
      temperature: 0.3
    });

    return new Response(JSON.stringify({ reply: aiResponse.response }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(
      JSON.stringify({ error: "小助手暫時忙碌中，請稍後再試或電郵 library@stm.edu.my。" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}