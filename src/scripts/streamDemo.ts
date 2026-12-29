import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});
const model = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";

const PROMPT =
  "Write a short, friendly checklist (6 bullet points) for first-time flyers in India.";

async function plain(): Promise<void> {
  const start = performance.now();
  const response = await ai.models.generateContent({
    model,
    contents: PROMPT,
    config: { maxOutputTokens: 800 },
  });

  const total = performance.now() - start;

  console.log(response.text);
  console.log(`\n[plain] total: ${Math.round(total)} ms`);
}

// Tukde tukde, jaise-jaise bante hain
async function streaming(): Promise<void> {
  const start = performance.now();
  let firstChunkMs: number | undefined;
  let usage: unknown;

  const stream = await ai.models.generateContentStream({
    model,
    contents: PROMPT,
    config: { maxOutputTokens: 800 },
  });

  for await (const chunk of stream) {
    if (firstChunkMs === undefined) {
      firstChunkMs = performance.now() - start;
    }
    if (chunk.text) {
      process.stdout.write(chunk.text);
    }
    if (chunk.usageMetadata) {
      usage = chunk.usageMetadata;
    }
  }

  const total = performance.now() - start;

  console.log(
    `\n\n[stream] first chunk: ${Math.round(firstChunkMs ?? total)} ms, total: ${Math.round(total)} ms`,
  );
  console.log("usage:", usage);
}

async function main(): Promise<void> {
  if (process.argv[2] === "plain") {
    await plain();
  } else {
    await streaming();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
