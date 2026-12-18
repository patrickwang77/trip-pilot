import { GoogleGenAI } from "@google/genai";
import type { GuideSource } from "@/types/trip";

export type InteractionInput = NonNullable<
  Parameters<GoogleGenAI["interactions"]["create"]>[0]["input"]
>;

export type InteractionContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      data: string;
      mime_type: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
    }
  | { type: "document"; data: string; mime_type: "application/pdf" };

export const GEMINI_MODEL = "gemini-4-hydrogen";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({ apiKey });
}

export function extractGroundingSources(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{
        type?: string;
        title?: string;
        url?: string;
      }>;
    }>;
  }>;
}): GuideSource[] {
  const seen = new Set<string>();
  const sources: GuideSource[] = [];

  for (const step of interaction.steps ?? []) {
    if (step.type !== "model_output") continue;
    for (const block of step.content ?? []) {
      if (block.type !== "text") continue;
      for (const ann of block.annotations ?? []) {
        if (ann.type === "url_citation" && ann.url && !seen.has(ann.url)) {
          seen.add(ann.url);
          sources.push({
            title: ann.title || ann.url,
            url: ann.url,
          });
        }
      }
    }
  }

  return sources.slice(0, 8);
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export async function runStructuredInteraction<T>({
  systemInstruction,
  input,
  schema,
  useSearch = true,
  parse,
}: {
  systemInstruction: string;
  input: InteractionInput;
  schema: Record<string, unknown>;
  useSearch?: boolean;
  parse: (obj: unknown) => T;
}): Promise<{ data: T; sources: GuideSource[] }> {
  const ai = getGeminiClient();

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input,
      tools: useSearch ? [{ type: "google_search" }] : undefined,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema,
      },
      store: false,
    });

    const text = interaction.output_text ?? "";
    const parsedJson = JSON.parse(stripJsonCodeFence(text));
    return {
      data: parse(parsedJson),
      sources: extractGroundingSources(interaction),
    };
  } catch (err) {
    // Fallback if combined tools + response_format rejects on an edge input
    if (useSearch) {
      const searchInteraction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input,
        tools: [{ type: "google_search" }],
        store: false,
      });

      const sources = extractGroundingSources(searchInteraction);
      const formatInteraction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          "Convert the following travel assistant content strictly into the requested JSON schema. Preserve every detail accurately in Traditional Chinese.",
        input: searchInteraction.output_text ?? "",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
        store: false,
      });

      const parsedJson = JSON.parse(
        stripJsonCodeFence(formatInteraction.output_text ?? "{}")
      );
      return {
        data: parse(parsedJson),
        sources,
      };
    }

    throw err;
  }
}
