import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { GoogleGenAI } from "@google/genai";

type Turn = { role: "user" | "model"; parts: { text: string }[] };

const ai = new GoogleGenAI({});
const model = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";

// History mein sirf itne aakhri turns (user + model). Pehle 12 rakho, experiments mein 2 karo
const MAX_TURNS = 12;

const SYSTEM_INSTRUCTION = [
  "You are a helpful assistant for a flight booking app",
  "Keep answers under 4 sentences",
  "You cannot see real flights or bookings yet. If asked for live data, say so and suggest using the search page",
].join();

// Hamesha user turn se shuru hone wali history
function trimHistory(history: Turn[], maxTurns: number): Turn[] {
  let start = Math.max(0, history.length - maxTurns);
  if (history[start]?.role === "model") {
    start += 1;
  }
  return history.slice(start);
}

function statusOf(err: unknown): number | undefined {
  return (err as { status?: number }).status;
}

//429 (rate limit) aur 503 (busy) par hi dobara koshish, baki errors turant bahar
async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempts++) {
    try {
      return await fn();
    } catch (err) {
      const status = statusOf(err);
      const retryable = status === 429 || status === 503;
      if (!retryable || attempt >= attempts) {
        throw err;
      }
      const waitMs = 1000 * 2 ** (attempts - 1);
      console.log(`(busy, retrying in ${waitMs / 1000}s...)`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

async function main(): Promise<void> {
  const rl = readline.createInterface({ input, output });
  const history: Turn[] = [];

  console.log('Chat started. "/reset" clears history, "/exit" quits');

  while (true) {
    const text = (await rl.question("\nYou: ")).trim();
    if (!text) continue;
    if (text === "/exit") break;
    if (text === "/reset") {
      history.length = 0;
      console.log("History cleared");
      continue;
    }
    history.push({ role: "user", parts: [{ text }] });
    const sent = trimHistory(history, MAX_TURNS);

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: sent,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            maxOutputTokens: 600,
          },
        }),
      );

      const reply = response.text?.trim();
      if (!reply) {
        console.log("(empty reply, try rephrasing)");
        history.pop(); // bina jawab wala user turn history mein mat chhodo
        continue;
      }
      history.push({ role: "model", parts: [{ text: reply }] });
      console.log(`\nAI: ${reply}`);

      const usage = response.usageMetadata;
      console.log(
        `[turns sent: ${sent.length} | input tokens: ${usage?.promptTokenCount} | output tokens: ${usage?.candidatesTokenCount}]`,
      );
    } catch (err) {
      history.pop(); // fail hui request ka user turn hatao, taaki dobara bhejne par duplicate na ho
      console.error(
        `\nError (status ${statusOf(err) ?? "unknown"}):`,
        err instanceof Error ? err.message : err,
      );
    }
  }
  rl.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
