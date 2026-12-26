const express = require("express");
const { GoogleGenAI } = require("@google/genai");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "my_secret_verify_token_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({ vertexai: true, apiKey: GEMINI_API_KEY });

const BOT_INSTRUCTIONS = `
You are a helpful, friendly WhatsApp AI assistant.
Keep your answers clear, polite, and concise so they are easy to read on a phone screen.
`;

// 1. Meta Webhook Verification (GET)
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified!");
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// 2. Receive Incoming WhatsApp Messages (POST)
app.post("/webhook", async (req, res) => {
  try {
    const body = req.body;

    if (body.object) {
      const entry = body.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      const message = value?.messages?.[0];

      if (message && message.type === "text") {
        const from = message.from;
        const userText = message.text.body;

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: userText,
          config: {
            systemInstruction: BOT_INSTRUCTIONS,
          },
        });

        const replyText = response.text || "Sorry, I couldn't process that right now.";
        const whatsappUrl = "https://" + "https://facebook.com" + PHONE_NUMBER_ID + "/messages";

        await fetch(whatsappUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${WHATSAPP_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: from,
            text: { body: replyText },
          }),
        });
      }
      return res.sendStatus(200);
    }
    return res.sendStatus(404);
  } catch (error) {
    console.error("Error handling message:", error);
    return res.sendStatus(500);
  }
});

app.get("/", (req, res) => {
  res.send("WhatsApp AI Bot is running!");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});


