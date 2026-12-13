import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

// One place for every Claude call in the app.
// AI_MODEL can be changed in the environment; claude-haiku-5-5 is the default (low cost).
// Set AI_MODEL=claude-opus-5-5 for stronger research and writing at a higher cost.
export const AI_MODEL = process.env.AI_MODEL || "claude-haiku-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

// Server-side fallback (re-runs a declined request on another model) exists only for these models.
const FALLBACK_MODELS = ["claude-opus-5-5", "claude-opus-5", "claude-fable-5-2", "claude-fable-5-1", "claude-sonnet-5-5"];
const fallback = () =>
  FALLBACK_MODELS.includes(AI_MODEL) ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {};

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic({ timeout: 240_000, maxRetries: 2 });
  return client;
}

export type AiUsage = { input: number; output: number; searches: number };

function addUsage(u: AiUsage, msg: Anthropic.Beta.BetaMessage) {
  u.input += msg.usage.input_tokens ?? 0;
  u.output += msg.usage.output_tokens ?? 0;
  u.searches += msg.usage.server_tool_use?.web_search_requests ?? 0;
}

function textOf(msg: Anthropic.Beta.BetaMessage) {
  return msg.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/**
 * Research with live web search and page fetching. Returns Claude's written findings.
 * Handles pause_turn (long server-side tool loops) by resending the paused turn.
 */
export async function research(system: string, prompt: string, opts: { maxSearches?: number } = {}) {
  const usage: AiUsage = { input: 0, output: 0, searches: 0 };
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt }];
  let container: string | undefined;
  let msg: Anthropic.Beta.BetaMessage | null = null;
  for (let i = 0; i < 6; i++) {
    msg = await getClient().beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      ...fallback(),
      system,
      output_config: { effort: "medium" },
      tools: [
        { type: "web_search_20260318", name: "web_search", max_uses: opts.maxSearches ?? 8 },
        { type: "web_fetch_20260318", name: "web_fetch", max_uses: 8 },
      ],
      messages,
      ...(container ? { container } : {}),
    });
    addUsage(usage, msg);
    if (msg.container?.id) container = msg.container.id;
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }
  if (!msg || msg.stop_reason === "refusal") return { text: "", usage };
  return { text: textOf(msg), usage };
}

/** Turns text into a typed object that matches the schema. */
export async function extract<T extends z.ZodType>(schema: T, system: string, prompt: string) {
  const msg = await getClient().beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16000,
    ...fallback(),
    system,
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: prompt }],
  });
  if (msg.stop_reason === "refusal") return null;
  return msg.parsed_output as z.infer<T> | null;
}

/** Short piece of writing, such as an email opener or a reply draft. */
export async function write(system: string, prompt: string) {
  const msg = await getClient().beta.messages.create({
    model: AI_MODEL,
    max_tokens: 4000,
    ...fallback(),
    system,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: prompt }],
  });
  if (msg.stop_reason === "refusal") return "";
  return textOf(msg).trim();
}
