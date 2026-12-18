import { getServerEnv } from "@/config/env";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_TEXT_MODEL = "openai/gpt-oss-20b";
const DEFAULT_GROQ_VISION_MODEL = "qwen/qwen3.8-27b";

function extractJsonBlock(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

export async function callGroqJson(params: {
  system: string;
  userText: string;
  imageBase64?: string;
  imageMediaType?: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  maxTokens?: number;
}): Promise<unknown | null> {
  const env = getServerEnv();
  if (!env.GROQ_API_KEY) return null;

  const hasImage = Boolean(params.imageBase64 && params.imageMediaType);
  const model = hasImage
    ? (env.GROQ_VISION_MODEL ?? DEFAULT_GROQ_VISION_MODEL)
    : (env.GROQ_TEXT_MODEL ?? DEFAULT_GROQ_TEXT_MODEL);

  const userContent = hasImage
    ? [
        { type: "text", text: params.userText },
        {
          type: "image_url",
          image_url: {
            url: `data:${params.imageMediaType};base64,${params.imageBase64}`,
          },
        },
      ]
    : params.userText;

  const response = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: params.maxTokens ?? 1200,
      ...(hasImage ? { reasoning_effort: "none" } : {}),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: userContent },
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Groq returned empty message content");
  }

  return extractJsonBlock(content);
}
