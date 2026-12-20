
export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    const reply = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          ...cors,
          "Content-Type": "application/json"
        }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    if (request.method === "GET") {
      return reply({
        status: "online",
        assistant: "SIYA AI"
      });
    }

    if (request.method !== "POST") {
      return reply({ error: "Method not allowed" }, 405);
    }

    try {
      if (!env.GEMINI_API_KEY) {
        return reply({ error: "API key missing" }, 500);
      }

      const body = await request.json();
      const message = String(body.message || "").trim();

      if (!message || message.length > 4000) {
        return reply({ error: "Please enter a valid message" }, 400);
      }

      const history = Array.isArray(body.history)
        ? body.history.slice(-8)
        : [];

      const contents = [];

      for (const item of history) {
        if (!item.text) continue;

        contents.push({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: String(item.text).slice(0, 1500) }]
        });
      }

      contents.push({
        role: "user",
        parts: [{
          text: "You are SIYA AI, a friendly personal assistant. Address the user as Babu. Speak naturally in Haryanvi, Hindi or English according to their language. Be helpful, warm and accurate.\n\nUser: " + message
        }]
      });

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 800
            }
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        return reply({
          error: data.error?.message || "AI service error"
        }, response.status);
      }

      const answer = data.candidates?.[0]?.content?.parts
        ?.map(p => p.text || "")
        .join("");

      if (!answer) {
        return reply({ error: "AI returned an empty response" }, 502);
      }

      return reply({ reply: answer });

    } catch (error) {
      return reply({ error: "Connection error. Try again." }, 500);
    }
  }
};
