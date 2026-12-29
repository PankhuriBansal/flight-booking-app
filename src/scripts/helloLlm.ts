import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});
const model = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";

async function main(): Promise<void> {
  const response = await ai.models.generateContent({
    model,
    contents:
      "Give me 3 things to check before booking a flight from Delhi to Mumbai",
    config: {
      systemInstruction:
        "You are a concise travel assistant for a flight booking app.",
      maxOutputTokens: 600,
    },
  });
  console.log(response.text);
  console.log("\nfinishReason:", response.candidates?.[0]?.finishReason);
  console.log("usage:", response.usageMetadata);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
