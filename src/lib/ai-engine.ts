import type {
  ChannelType,
  RubricScore,
  Scenario,
  ScenarioCategory,
  SlideArtifact,
  TranscriptTurn,
} from "./types";
import { resolveSpokenLanguage } from "./languages";
import {
  getLearningPromptContext,
  inspectAndHealTurn,
  isAffirmativeCue,
  isClosingCue,
  isRateOrFeeQuery,
  recordTurnLearning,
} from "./learning-engine";
import { getResolvedProviders } from "./provider-config";

interface GeneratedDraft {
  title: string;
  category: ScenarioCategory;
  description: string;
  personaName: string;
  personaRole: string;
  overview: string;
  instructions: string;
  goal: string;
  systemPrompt: string;
  openingLine: string;
  channels: ChannelType[];
  rubric: Scenario["rubric"];
  stages?: Scenario["stages"];
}

const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";
const OLLAMA_VOICE_MODEL = process.env.OLLAMA_VOICE_MODEL || "qwen2.5:0.5b";
const VOICE_NUM_CTX = 1536;

function pickVoiceOllamaModel(): string {
  // Always use full reasoning model (qwen2.5:3b) so English, Hindi, Hinglish, and unexpected questions reason accurately
  return OLLAMA_MODEL;
}

export async function warmLocalLLM(_spokenLanguage?: string): Promise<void> {
  void _spokenLanguage;
  const providers = await getResolvedProviders();
  if (
    providers.preferredBrain === "gemini" && providers.geminiApiKey ||
    providers.preferredBrain === "openai" && providers.openaiApiKey
  ) {
    return;
  }
  const targetModel = pickVoiceOllamaModel();
  try {
    await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: targetModel,
        stream: false,
        keep_alive: "30m",
        messages: [{ role: "user", content: "hi" }],
        options: { num_predict: 1, num_ctx: VOICE_NUM_CTX },
      }),
    });
  } catch {
    // Optional pre-warm
  }
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

interface LlmCallOpts {
  model?: string;
  pipeline?: string;
  numCtx?: number;
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

function toGeminiPayload(messages: ChatMessage[], opts?: LlmCallOpts) {
  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
  return {
    ...(systemParts ? { systemInstruction: { parts: [{ text: systemParts }] } } : {}),
    contents,
    generationConfig: {
      temperature: opts?.temperature ?? 0.6,
      maxOutputTokens: opts?.maxTokens ?? 320,
      ...(opts?.json ? { responseMimeType: "application/json" } : {}),
    },
  };
}

async function callGeminiLLM(
  apiKey: string,
  messages: ChatMessage[],
  opts?: LlmCallOpts
): Promise<{ text: string; provider: "gemini" } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 20000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(toGeminiPayload(messages, opts)),
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
    return text ? { text, provider: "gemini" } : null;
  } catch {
    return null;
  }
}

async function streamGeminiLLM(
  apiKey: string,
  messages: ChatMessage[],
  onDelta: (delta: string) => void,
  opts?: LlmCallOpts
): Promise<{ text: string; provider: "gemini" } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 20000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(toGeminiPayload(messages, opts)),
      }
    );
    clearTimeout(timer);
    if (!res.ok || !res.body) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const parsed = JSON.parse(raw) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const piece = parsed.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          if (piece) {
            full += piece;
            onDelta(piece);
          }
        } catch {
          // ignore partial SSE line
        }
      }
    }
    const clean = full.trim();
    return clean ? { text: clean, provider: "gemini" } : null;
  } catch {
    return null;
  }
}

async function streamOpenAILLM(
  apiKey: string,
  messages: ChatMessage[],
  onDelta: (delta: string) => void,
  opts?: LlmCallOpts
): Promise<{ text: string; provider: "openai" } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 20000);
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "gpt-4o-mini",
        stream: true,
        messages,
        max_tokens: opts?.maxTokens ?? 180,
        temperature: opts?.temperature ?? 0.6,
      }),
    });
    clearTimeout(timer);
    if (!res.ok || !res.body) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const parsed = JSON.parse(raw) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const piece = parsed.choices?.[0]?.delta?.content ?? "";
          if (piece) {
            full += piece;
            onDelta(piece);
          }
        } catch {
          // ignore partial SSE line
        }
      }
    }
    const clean = full.trim();
    return clean ? { text: clean, provider: "openai" } : null;
  } catch {
    return null;
  }
}

async function streamChatLLM(
  messages: ChatMessage[],
  onDelta: (delta: string) => void,
  opts?: LlmCallOpts
): Promise<{ text: string; provider: "gemini" | "openai" | "ollama" } | null> {
  const providers = await getResolvedProviders();
  const preferGeminiFirst =
    providers.preferredBrain === "gemini" ||
    (providers.preferredBrain === "auto" &&
      (opts?.pipeline === "galaxy" || !providers.openaiApiKey));

  if (providers.preferredBrain !== "ollama") {
    if (preferGeminiFirst && providers.geminiApiKey) {
      const gem = await streamGeminiLLM(providers.geminiApiKey, messages, onDelta, opts);
      if (gem) return gem;
    }
    if (providers.openaiApiKey) {
      const oai = await streamOpenAILLM(providers.openaiApiKey, messages, onDelta, opts);
      if (oai) return oai;
    }
    if (!preferGeminiFirst && providers.geminiApiKey) {
      const gem = await streamGeminiLLM(providers.geminiApiKey, messages, onDelta, opts);
      if (gem) return gem;
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 25000);
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: opts?.model ?? OLLAMA_VOICE_MODEL,
        stream: true,
        keep_alive: "30m",
        messages,
        options: {
          temperature: opts?.temperature ?? 0.42,
          repeat_penalty: 1.32,
          repeat_last_n: 64,
          top_p: 0.9,
          num_predict: opts?.maxTokens ?? 92,
          num_ctx: opts?.numCtx ?? VOICE_NUM_CTX,
        },
      }),
    });
    clearTimeout(timer);

    if (!res.ok || !res.body) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const raw of lines) {
        if (!raw.trim()) continue;
        try {
          const chunk = JSON.parse(raw) as {
            message?: { content?: string };
            done?: boolean;
          };
          const piece = chunk.message?.content ?? "";
          if (piece) {
            full += piece;
            onDelta(piece);
          }
        } catch {
          // ignore partial JSON line
        }
      }
    }

    const trimmed = full.trim();
    if (trimmed) return { text: trimmed, provider: "ollama" };
  } catch {
    // Fall back to non-streaming / fallback
  }
  return null;
}

async function callChatLLM(
  messages: ChatMessage[],
  opts?: LlmCallOpts
): Promise<{ text: string; provider: "gemini" | "openai" | "ollama" } | null> {
  const providers = await getResolvedProviders();
  const preferGeminiFirst =
    providers.preferredBrain === "gemini" ||
    (providers.preferredBrain === "auto" &&
      (opts?.pipeline === "galaxy" || !providers.openaiApiKey));

  if (providers.preferredBrain !== "ollama") {
    if (preferGeminiFirst && providers.geminiApiKey) {
      const gem = await callGeminiLLM(providers.geminiApiKey, messages, opts);
      if (gem) return gem;
    }

    if (providers.openaiApiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${providers.openaiApiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages,
            max_tokens: opts?.maxTokens ?? 320,
            temperature: opts?.temperature ?? 0.65,
            ...(opts?.json ? { response_format: { type: "json_object" } } : {}),
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = json.choices?.[0]?.message?.content?.trim();
          if (content) return { text: content, provider: "openai" };
        }
      } catch {
        // Fall through
      }
    }

    if (!preferGeminiFirst && providers.geminiApiKey) {
      const gem = await callGeminiLLM(providers.geminiApiKey, messages, opts);
      if (gem) return gem;
    }
  }

  // Local Ollama fallback
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 45000);
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: opts?.model ?? OLLAMA_MODEL,
        stream: false,
        keep_alive: "30m",
        messages,
        ...(opts?.json ? { format: "json" } : {}),
        options: {
          temperature: opts?.temperature ?? 0.45,
          repeat_penalty: 1.3,
          repeat_last_n: 64,
          top_p: 0.9,
          num_predict: opts?.maxTokens ?? 180,
          num_ctx: opts?.numCtx ?? 2048,
        },
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        message?: { content?: string };
      };
      const content = data.message?.content?.trim();
      if (content) return { text: content, provider: "ollama" };
    }
  } catch {
    // Fall back to deterministic simulator
  }

  return null;
}

export function interpolateVariables(
  template: string,
  variables?: Record<string, string>
): string {
  if (!variables) return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key: string) => {
    return variables[key]?.trim() ? variables[key] : `{{${key}}}`;
  });
}

function inferCategory(prompt: string): ScenarioCategory {
  const lower = prompt.toLowerCase();
  if (/(sell|sales|cold call|demo|pitch|objection|lead|prospect|pricing)/.test(lower)) {
    return "Sales";
  }
  if (/(hire|hiring|interview|screen|candidate|recruiter|pm|product manager)/.test(lower)) {
    return lower.includes("product") ? "Product Manager" : "Hiring";
  }
  if (/(engineer|system design|code|architecture|backend|frontend)/.test(lower)) {
    return "Software Engineer";
  }
  if (/(mba|admissions|school|alumni)/.test(lower)) {
    return "MBA";
  }
  if (/(coach|reflection|mentor|leader|executive|negotiate)/.test(lower)) {
    return "Coaching";
  }
  return "Sales";
}

function inferChannels(prompt: string, explicitChannel?: string): ChannelType[] {
  const channels = new Set<ChannelType>(["Web"]);
  const text = `${prompt} ${explicitChannel ?? ""}`.toLowerCase();
  if (text.includes("phone") || text.includes("call") || text.includes("cold")) {
    channels.add("Phone number");
  }
  if (text.includes("meet") || text.includes("zoom") || text.includes("teams")) {
    channels.add("Online meetings");
  }
  if (text.includes("website") || text.includes("embed") || text.includes("screen")) {
    channels.add("Website");
  }
  if (text.includes("mcp") || text.includes("claude") || text.includes("chatgpt")) {
    channels.add("ChatGPT / Claude");
  }
  return Array.from(channels);
}

export async function generateAgentBlueprint(
  prompt: string,
  channelHint?: string
): Promise<GeneratedDraft> {
  const trimmed = prompt.trim() || "Interactive AI voice teammate";

  const llmRes = await callChatLLM(
    [
      {
        role: "system",
        content:
          "Generate a JSON object for a conversational AI voice scenario with keys: title, category (one of Sales, Hiring, Coaching, Product Manager, Software Engineer, Leadership, MBA), description, personaName, personaRole, overview, instructions, goal, systemPrompt, openingLine, rubric (array of 4 objects with id, name, description, weight summing to 100), and stages (array of 3 objects with id, title, objective).",
      },
      {
        role: "user",
        content: `Prompt: ${trimmed}. Channel hint: ${channelHint ?? "Web"}`,
      },
    ],
    { json: true, maxTokens: 700 }
  );

  if (llmRes) {
    try {
      const parsed = JSON.parse(llmRes.text);
      if (parsed.title && parsed.systemPrompt) {
        return {
          title: String(parsed.title),
          category: inferCategory(String(parsed.category ?? trimmed)),
          description: String(parsed.description ?? trimmed),
          personaName: String(
            parsed.personaName ?? (detectHindiContent(trimmed) ? "Priya Sharma" : "Jordan Hayes")
          ),
          personaRole: String(parsed.personaRole ?? "AI Voice Assistant"),
          overview: String(parsed.overview ?? trimmed),
          instructions: String(parsed.instructions ?? "Engage naturally and test edge cases."),
          goal: String(parsed.goal ?? "Complete the conversation with clear next steps."),
          systemPrompt: String(parsed.systemPrompt),
          openingLine: String(
            parsed.openingLine ??
              (detectHindiContent(trimmed)
                ? "Namaste ji! Main aapki kaise madad kar sakti hoon?"
                : "Hi! How can I assist you today?")
          ),
          channels: inferChannels(trimmed, channelHint),
          rubric:
            Array.isArray(parsed.rubric) && parsed.rubric.length > 0
              ? parsed.rubric
              : [
                  { id: "r1", name: "Clarity", description: "Clear, concise messaging", weight: 25 },
                  { id: "r2", name: "Discovery", description: "Uncovers context and pain", weight: 25 },
                  { id: "r3", name: "Objection Handling", description: "Addresses pushback calmly", weight: 25 },
                  { id: "r4", name: "Next Steps", description: "Confirms concrete close", weight: 25 },
                ],
          stages:
            Array.isArray(parsed.stages) && parsed.stages.length > 0
              ? parsed.stages
              : undefined,
        };
      }
    } catch {
      // Fall through to deterministic generator
    }
  }

  const category = inferCategory(trimmed);
  const channels = inferChannels(trimmed, channelHint);
  const cleanTitle =
    trimmed.length > 52 ? `${trimmed.slice(0, 49).trim()}...` : trimmed;

  return {
    title: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
    category,
    description: `Custom live AI teammate built from: "${trimmed}"`,
    personaName: category === "Hiring" ? "Elena Navarro" : "Jordan Hayes",
    personaRole: category === "Hiring" ? "Hiring Lead" : "VP of Operations",
    overview: `Interactive ${category.toLowerCase()} voice teammate configured around your brief: ${trimmed}.`,
    instructions:
      "Speak or type naturally as you run through the scenario. Focus on discovery, clear framing, and decisive next steps.",
    goal: "Successfully navigate pushback and reach a clear, measurable outcome.",
    systemPrompt: `You are an authentic ${category} counterparty. Scenario brief: ${trimmed}. Respond naturally in 2-3 spoken sentences, directly answering what the user said and asking a sharp follow-up.`,
    openingLine:
      "Hi there—thanks for connecting. Tell me briefly what we're focusing on today.",
    channels,
    rubric: [
      { id: "r1", name: "Opening & Framing", description: "Sets crisp context and earns engagement early", weight: 25 },
      { id: "r2", name: "Discovery & Listening", description: "Asks targeted questions and adapts to responses", weight: 25 },
      { id: "r3", name: "Value & Objection Handling", description: "Addresses pushback with specific proof", weight: 30 },
      { id: "r4", name: "Closing & Next Steps", description: "Secures an explicit follow-up commitment", weight: 20 },
    ],
    stages: [
      { id: "st-1", title: "Opening & Context", objective: "Establish rapport and frame agenda" },
      { id: "st-2", title: "Discovery & Objections", objective: "Address core pushback with proof" },
      { id: "st-3", title: "Close & Next Step", objective: "Confirm concrete follow-up action" },
    ],
  };
}

function trimToCleanSentence(text: string): string {
  const clean = text.trim();
  if (!clean) return clean;
  if (/[।.!?]["']?$/.test(clean)) return clean;
  const lastEnd = Math.max(
    clean.lastIndexOf("। "),
    clean.lastIndexOf(". "),
    clean.lastIndexOf("! "),
    clean.lastIndexOf("? "),
    clean.lastIndexOf("।"),
    clean.lastIndexOf("."),
    clean.lastIndexOf("!"),
    clean.lastIndexOf("?")
  );
  if (lastEnd > Math.floor(clean.length * 0.45)) {
    return clean.slice(0, lastEnd + 1).trim();
  }
  return clean;
}

function pickRelevantKnowledge(
  knowledgeNotes: string | undefined,
  userMessage: string,
  maxChars = 320
): string {
  const raw = knowledgeNotes?.trim();
  if (!raw) return "";
  if (raw.length <= maxChars) return raw;

  const queryWords = userMessage
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((w) => w.length >= 3);

  const lines = raw
    .split(/\r?\n+|(?<=[.!?।])\s+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  if (lines.length <= 1 || queryWords.length === 0) {
    return raw.slice(0, maxChars);
  }

  const scored = lines.map((line, idx) => {
    const lower = line.toLowerCase();
    let score = idx === 0 ? 0.5 : 0;
    for (const w of queryWords) {
      if (lower.includes(w)) score += 2;
    }
    return { line, idx, score };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const chosen: Array<{ line: string; idx: number }> = [];
  let len = 0;
  for (const item of scored) {
    if (len + item.line.length + 2 > maxChars && chosen.length > 0) continue;
    chosen.push({ line: item.line, idx: item.idx });
    len += item.line.length + 2;
    if (len >= maxChars - 20) break;
  }
  chosen.sort((a, b) => a.idx - b.idx);
  return chosen.map((c) => c.line).join(" ").slice(0, maxChars);
}

const STOP_WORDS = new Set([
  "the",
  "is",
  "are",
  "what",
  "how",
  "when",
  "can",
  "you",
  "your",
  "about",
  "for",
  "with",
  "that",
  "this",
  "have",
  "will",
  "they",
  "their",
  "them",
  "tell",
  "me",
  "please",
  "already",
  "customer",
  "says",
  "asks",
  "shows",
  "does",
  "hai",
  "hain",
  "kya",
  "aap",
  "hum",
  "mein",
]);

function tokenizeMeaningful(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function matchConditionalScriptRule(
  scenario: Scenario,
  userMessage: string
): { condition: string; response: string; confidence: number } | null {
  const source = [
    scenario.knowledgeNotes ?? "",
    scenario.systemPrompt ?? "",
    scenario.instructions ?? "",
  ]
    .filter(Boolean)
    .join("\n");
  if (!source) return null;

  const rules: Array<{ condition: string; response: string }> = [];

  // 1. Parse "If the customer says/asks/shows/is/needs X, respond: Y"
  const ifRuleRegex =
    /If\s+(?:the\s+)?(?:customer|caller|user|prospect|client)\s+([^.\n:]{4,110}?)[,:]\s*respond\s*:?\s*([\s\S]+?)(?=(?:\s*If\s+(?:the\s+)?(?:customer|caller|user|prospect|client)\b|\n\s*\*\*|$))/gi;
  for (const m of source.matchAll(ifRuleRegex)) {
    const cond = m[1]?.trim();
    const resp = m[2]?.replace(/\s+/g, " ").trim();
    if (cond && resp && resp.length >= 8) {
      rules.push({ condition: cond, response: resp });
    }
  }

  // 2. Parse dialogue turns "**CUSTOMER:** ... **AI VOICE ASSISTANT:** ..."
  const dialogueRegex =
    /\*\*(?:CUSTOMER|USER|CALLER)\s*:?\*\*\s*([^\n*]+(?:\n(?!\*\*)[^\n*]+)*)\s+\*\*(?:AI VOICE ASSISTANT|AI ASSISTANT|AGENT|ASSISTANT)\s*:?\*\*\s*([^\n*]+(?:\n(?!\*\*)[^\n*]+)*)/gi;
  for (const m of source.matchAll(dialogueRegex)) {
    const cond = m[1]?.replace(/\s+/g, " ").trim();
    const resp = m[2]?.replace(/\s+/g, " ").trim();
    if (cond && resp && resp.length >= 8) {
      rules.push({ condition: cond, response: resp });
    }
  }

  if (rules.length === 0) return null;

  const userLower = userMessage.toLowerCase();
  const userTokens = new Set(tokenizeMeaningful(userLower));
  let best: { condition: string; response: string; confidence: number } | null = null;

  for (const rule of rules) {
    const condLower = rule.condition.toLowerCase();
    const condTokens = tokenizeMeaningful(condLower);
    if (condTokens.length === 0) continue;

    let overlap = 0;
    for (const tok of condTokens) {
      if (userTokens.has(tok) || userLower.includes(tok)) {
        overlap += 1;
      }
    }

    // Extra boost for explicit negative intent matching ("not interested" vs "interested")
    const condNeg = /\bnot\s+interested|no\b|busy\b|later\b/.test(condLower);
    const userNeg = /\bnot\s+interested|no\s+thanks|don'?t\s+want|nahi\b|busy\b/.test(userLower);
    if (condNeg !== userNeg && /\binterested\b/.test(condLower) && /\binterested\b/.test(userLower)) {
      continue;
    }

    let confidence = overlap / Math.max(1, Math.min(condTokens.length, 4));
    if (condNeg && userNeg) confidence = Math.max(confidence, 0.85);
    if (userLower.includes("minimum") && condLower.includes("minimum")) confidence = Math.max(confidence, 0.85);
    if (
      /(interest rate|rates|byaj|return)/.test(userLower) &&
      /(interest rate|rates|byaj|return)/.test(condLower)
    ) {
      confidence = Math.max(confidence, 0.85);
    }
    if (
      /(what is|explain|familiar|know about)/.test(userLower) &&
      /(what a|what is|already know|familiar)/.test(condLower) &&
      overlap >= 1
    ) {
      confidence = Math.max(confidence, 0.72);
    }

    if (confidence > (best?.confidence ?? 0)) {
      best = { ...rule, confidence };
    }
  }

  return best && best.confidence >= 0.45 ? best : null;
}

function buildConductorDirective(
  scenario: Scenario,
  transcript: TranscriptTurn[]
): { systemDirective: string; uiHint?: string } {
  if (scenario.strategy?.conductorEnabled === false) {
    return { systemDirective: "" };
  }
  const stages = scenario.stages ?? [];
  const totalTurns = transcript.length;
  const maxTurnsEstimate = Math.max(8, (scenario.durationMinutes || 15) * 2);

  if (stages.length > 0) {
    const stageIdx = Math.min(stages.length - 1, Math.floor(totalTurns / 4));
    const currentStage = stages[stageIdx];
    const timeCue =
      totalTurns >= maxTurnsEstimate - 2
        ? " Approaching end of session—summarize next steps and close politely."
        : "";
    return {
      systemDirective: ` Conductor Stage ${stageIdx + 1}/${stages.length} (${currentStage.title}): ${currentStage.objective}.${timeCue}`,
      uiHint: `Conductor Stage ${stageIdx + 1}/${stages.length} · ${currentStage.title}: ${currentStage.objective}`,
    };
  }

  return {
    systemDirective: "",
    uiHint: scenario.rubric[0]
      ? `Conductor: Keep conversation aligned with "${scenario.rubric[0].name}" & "${scenario.goal}".`
      : undefined,
  };
}

function detectCustomerTurnLanguage(
  userMessage: string,
  scenarioSpokenLanguage?: string,
  scenarioContextText = ""
): { mode: "hindi-devanagari" | "hinglish" | "english" | "scenario"; rule: string } {
  const msg = userMessage.trim();
  if (/[\u0900-\u097F]/.test(msg)) {
    return {
      mode: "hindi-devanagari",
      rule: "CRITICAL: Customer wrote in Hindi. You MUST reply in polite Hindi/Hinglish (not English) matching their language.",
    };
  }
  const hinglishHits = msg.match(
    /\b(namaste|namaskar|aap|aapke|aapko|hum|humare|hamare|mujhe|mujhko|mera|meri|mere|kya|kaise|kaisa|kaisi|kitna|kitne|kitni|kab|kahan|kyon|kyu|batao|bataiye|samjhao|samjha|chahiye|hoga|hogi|honge|karna|karke|karo|paise|beech|nikalne|nikalna|khata|byaj|yojana|madad|dhanyavaad|shukriya|kripya|haan|nahi|nahe|acha|achha|theek|thik|abhi|baad|mein|se|ko|ka|ki|ke|hai|hain|hoon|hu|tha|thi|the|toh|to|aur|par|agar|ya|bhi|sirf|koi|kuch|sab|sabh|sakta|sakti|gaya|milta|milti|lagta|lagti)\b/gi
  );
  if ((hinglishHits?.length ?? 0) >= 2) {
    return {
      mode: "hinglish",
      rule: "CRITICAL: Customer spoke in Hindi/Hinglish. You MUST reply in warm conversational Roman Hinglish (e.g. 'Ji bilkul, main aapko batati hoon...'), NOT pure English!",
    };
  }

  const scenarioIsHindi =
    resolveSpokenLanguage(scenarioSpokenLanguage).whisperCode !== "en" ||
    detectHindiContent(scenarioContextText);

  const engWords = msg.split(/\s+/).filter((w) => /^[a-zA-Z]{2,}$/.test(w));
  const explicitEnglishSwitch =
    /\b(in english|speak english|english mein|talk in english)\b/i.test(msg) ||
    (engWords.length >= 4 && (hinglishHits?.length ?? 0) === 0);

  if (scenarioIsHindi && !explicitEnglishSwitch) {
    return {
      mode: "hinglish",
      rule: "CRITICAL: The scenario script and language are Hindi/Hinglish. Reply warmly in natural Indian conversational Hinglish (e.g. 'Namaste ji! Bilkul, main Priya Sharma...'), NOT English!",
    };
  }

  if (scenarioIsHindi && explicitEnglishSwitch) {
    return {
      mode: "english",
      rule: "CRITICAL: Customer explicitly spoke in full English. Adapt politely and reply in clear conversational English.",
    };
  }

  return {
    mode: "scenario",
    rule: "Reply in clear, polite conversational English.",
  };
}

function resolveTemplateConditions(
  text: string,
  channel?: ChannelType
): string {
  const sessionType = channel === "Phone number" ? "sip_outbound" : "web";
  return text.replace(
    /\{%\s*if\s+tt_session_type\s*==\s*["']([^"']+)["']\s*%\}([\s\S]*?)(?:\{%\s*else\s*%\}([\s\S]*?))?\{%\s*endif\s*%\}/gi,
    (_, targetType: string, ifBody: string, elseBody = "") => {
      return targetType.trim().toLowerCase() === sessionType ? ifBody.trim() : elseBody.trim();
    }
  );
}

function distillInstructionsForVoice(
  rawInstructions: string,
  userMessage: string,
  maxChars = 1050
): string {
  const clean = rawInstructions.trim();
  if (clean.length <= maxChars) return clean;

  // Split into titled sections (supports "## HEADING" or "UPPERCASE HEADING")
  const rawLines = clean.split(/\r?\n/);
  const sections: Array<{ title: string; body: string }> = [];
  let curTitle = "OVERVIEW";
  let curLines: string[] = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    const isHeading =
      /^#+\s+.+/.test(trimmed) ||
      (/^[A-Z][A-Z0-9 &/-]{3,42}$/.test(trimmed) && trimmed.length >= 4);
    if (isHeading) {
      if (curLines.length > 0) {
        sections.push({ title: curTitle, body: curLines.join(" ").replace(/\s+/g, " ").trim() });
      }
      curTitle = trimmed.replace(/^#+\s*/, "");
      curLines = [];
    } else if (trimmed) {
      curLines.push(trimmed);
    }
  }
  if (curLines.length > 0) {
    sections.push({ title: curTitle, body: curLines.join(" ").replace(/\s+/g, " ").trim() });
  }

  if (sections.length <= 1) {
    return pickRelevantKnowledge(clean, userMessage, maxChars);
  }

  const queryWords = tokenizeMeaningful(userMessage);
  const picked: string[] = [];
  let used = 0;

  const tryAdd = (title: string, body: string, limit: number) => {
    const snippet = `${title}: ${body.slice(0, limit)}`;
    if (used + snippet.length + 2 <= maxChars || picked.length === 0) {
      picked.push(snippet);
      used += snippet.length + 2;
      return true;
    }
    return false;
  };

  // Always retain primary identity/objective and accuracy/security sections first
  const priorityOrder = sections
    .map((sec, idx) => {
      const upper = sec.title.toUpperCase();
      let score = idx === 0 ? 100 : idx === 1 ? 85 : 10;
      if (/(KNOWLEDGE|ACCURACY|VERIFY|RULES|SECURITY|OTP)/.test(upper)) score += 60;
      if (/(OBJECTIVE|IDENTITY|ROLE)/.test(upper)) score += 50;
      if (/(OBJECTION|ENDING)/.test(upper) && /(busy|not interested|time|bye|thanks|no\b)/i.test(userMessage)) {
        score += 75;
      }
      const lowerBody = `${sec.title} ${sec.body}`.toLowerCase();
      for (const w of queryWords) {
        if (lowerBody.includes(w)) score += 18;
      }
      return { sec, idx, score };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  for (const item of priorityOrder) {
    if (used >= maxChars - 60) break;
    const budget = Math.min(280, maxChars - used);
    if (budget < 70) break;
    tryAdd(item.sec.title, item.sec.body, budget);
  }

  return picked.join("\n").slice(0, maxChars);
}

function buildTurnMessages(
  scenario: Scenario,
  transcript: TranscriptTurn[],
  userMessage: string,
  variables?: Record<string, string>,
  matchedRule?: { condition: string; response: string; confidence: number } | null,
  conductorDirective = "",
  learnedContext = ""
): ChatMessage[] {
  const resolvedPrompt = resolveTemplateConditions(
    interpolateVariables(scenario.systemPrompt, variables),
    scenario.channels?.[0]
  );
  const fullKnowledge = interpolateVariables(scenario.knowledgeNotes ?? "", variables).trim();
  const combinedContext = `${resolvedPrompt}\n${scenario.description}\n${fullKnowledge}`;
  const isHindiContext =
    resolveSpokenLanguage(scenario.spokenLanguage).whisperCode !== "en" ||
    detectHindiContent(combinedContext);
  const extractedPersona = extractPersonaFromScript(resolvedPrompt, isHindiContext, scenario);
  const effectivePersonaName =
    !scenario.personaName?.trim() ||
    (scenario.personaName === "Alex Mercer" && extractedPersona.personaName !== "Alex Mercer")
      ? extractedPersona.personaName
      : scenario.personaName;
  const effectivePersonaRole =
    !scenario.personaRole?.trim() || scenario.personaRole === "AI Teammate"
      ? extractedPersona.personaRole
      : scenario.personaRole;

  const distilledRules = distillInstructionsForVoice(resolvedPrompt, userMessage, 960);
  const knowledgeBlock =
    fullKnowledge.length <= 650
      ? fullKnowledge
      : pickRelevantKnowledge(fullKnowledge, userMessage, 650);

  const turnLang = detectCustomerTurnLanguage(
    userMessage,
    scenario.spokenLanguage,
    combinedContext
  );
  const softGuidance = matchedRule
    ? `\nRelevant script guideline: "${matchedRule.response}"`
    : "";

  const isHinglishTurn =
    turnLang.mode === "hinglish" || turnLang.mode === "hindi-devanagari";
  const rateAsked = isRateOrFeeQuery(userMessage);
  const otpAsked = /\b(otp|pin|cvv|password|credential)\b/i.test(userMessage);
  const affirmative = isAffirmativeCue(userMessage);
  const closing = isClosingCue(userMessage);

  const situationalCue = closing
    ? isHinglishTurn
      ? `IMPORTANT: Customer said they have no doubts or are done ("${userMessage}"). Thank them warmly for their time and politely close the call WITHOUT asking more questions.`
      : `IMPORTANT: Customer indicated they are done or have no questions ("${userMessage}"). Thank them politely and close the conversation cleanly.`
    : affirmative
      ? isHinglishTurn
        ? `IMPORTANT: Customer agreed/said yes ("${userMessage}"). Continue from your previous message by briefly sharing 1-2 simple benefits/overview points of ${scenario.title || "the scheme"} (do NOT mention interest rate unless asked) and ask 1 polite follow-up question.`
        : `IMPORTANT: Customer said yes ("${userMessage}"). Directly address the topic from your previous turn clearly in 1-2 short sentences and ask 1 natural follow-up.`
      : "";

  const focusedStyleExamples = isHinglishTurn
    ? [
        `Language & Tone: Speak ONLY as ${effectivePersonaName} in natural, polite Indian Hinglish (NO repeated words, NO English switching unless customer switches).`,
        rateAsked
          ? `- Rate/Fee question when exact rate isn't in facts: "Is scheme ka exact rate aapke deposit aur bank ki current policy par depend karta hai; main ise abhi verify nahi kar paa rahi hoon, kripya official website ya branch se confirm kar lein."`
          : "",
        otpAsked
          ? `- Security/OTP question: "Ji bilkul nahi, aapko apna OTP, ATM PIN, CVV ya password kabhi share nahi karna hai—bank aisi confidential details kabhi nahi maangta."`
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return [
    {
      role: "system",
      content: [
        `You are ${effectivePersonaName}, ${effectivePersonaRole}. Campaign: ${scenario.title}. Goal: ${scenario.goal || scenario.description}.`,
        `Script Rules:\n${distilledRules}`,
        knowledgeBlock ? `Verified Facts:\n${knowledgeBlock}` : "",
        learnedContext,
        conductorDirective ? `Pacing:${conductorDirective}` : "",
        softGuidance,
        situationalCue,
        `Core Behavior: Answer the customer's latest message logically using Verified Facts and prior turns. NEVER repeat phrases like 'aapke paas aapke paas'. NEVER invent undisclosed interest rates, fees, or documents. Reply in 1-2 short, natural spoken sentences.`,
        focusedStyleExamples || turnLang.rule,
      ]
        .filter(Boolean)
        .join("\n"),
    },
    ...transcript.slice(-6).map((t) => ({
      role: (t.speaker === "user" ? "user" : "assistant") as "user" | "assistant",
      content: t.text,
    })),
    {
      role: "user",
      content: userMessage,
    },
  ];
}

function finalizeTurnOutput(
  scenario: Scenario,
  rawReply: string,
  provider: string,
  conductorHint?: string
): {
  reply: string;
  provider: string;
  artifact?: SlideArtifact;
  conductorHint?: string;
} {
  let reply = rawReply;
  let artifact: SlideArtifact | undefined;

  const artMatch = reply.match(/\[ARTIFACT:([^|\]]+)\|([^\]]+)\]/i);
  if (artMatch) {
    reply = reply.replace(artMatch[0], "").trim();
    const bullets = artMatch[2]
      .split("|")
      .map((b) => b.trim())
      .filter(Boolean);
    artifact = {
      id: `art-${Date.now()}`,
      title: artMatch[1].trim(),
      bullets: bullets.length ? bullets : [reply.slice(0, 100)],
      kind: "slide",
      createdAt: new Date().toISOString(),
    };
  }

  reply = trimToCleanSentence(reply);

  // Guard against unverified percentage/fee hallucinations when strict factual rules apply
  const sourceFacts = `${scenario.systemPrompt ?? ""} ${scenario.knowledgeNotes ?? ""}`;
  const mentionsUnverifiedRate = /\b\d+(?:\.\d+)?\s*%/.test(reply) && !/\d+(?:\.\d+)?\s*%/.test(sourceFacts);
  const strictBankingRules = /(invent na karein|never invent|verified information|bank ke official)/i.test(sourceFacts);
  if (mentionsUnverifiedRate && strictBankingRules) {
    const isHi =
      resolveSpokenLanguage(scenario.spokenLanguage).whisperCode !== "en" ||
      detectHindiContent(reply);
    reply = isHi
      ? "Is particular information ko main abhi verify nahi kar paa rahi hoon. Aapko accurate interest rate aur details ke liye main suggest karungi ki aap bank ke official channel ya nearest branch se confirm kar lein."
      : "I cannot verify that exact rate right now. To give you accurate details, I suggest checking our bank's official website or visiting the nearest branch.";
  }

  return { reply, provider, artifact, conductorHint };
}

export async function generateAssistantTurn(
  scenario: Scenario,
  transcript: TranscriptTurn[],
  userMessage: string,
  variables?: Record<string, string>,
  onDelta?: (delta: string) => void
): Promise<{
  reply: string;
  provider: string;
  artifact?: SlideArtifact;
  conductorHint?: string;
}> {
  const matchedRule = matchConditionalScriptRule(scenario, userMessage);
  const conductor = buildConductorDirective(scenario, transcript);
  const learnedContext = await getLearningPromptContext(scenario.id, userMessage);

  const messages = buildTurnMessages(
    scenario,
    transcript,
    userMessage,
    variables,
    matchedRule,
    conductor.systemDirective,
    learnedContext
  );
  const voiceModel = pickVoiceOllamaModel();
  let streamAccum = "";
  let stopStreamingDeltas = false;
  const safeOnDelta = onDelta
    ? (piece: string) => {
        if (stopStreamingDeltas) return;
        streamAccum += piece;
        if (/\b(\w+(?:\s+\w+){0,2})(?:\s+\1){1,}/i.test(streamAccum)) {
          stopStreamingDeltas = true;
          return;
        }
        onDelta(piece);
      }
    : undefined;

  const llmRes = safeOnDelta
    ? await streamChatLLM(messages, safeOnDelta, {
        model: voiceModel,
        pipeline: scenario.aiPipeline,
        numCtx: VOICE_NUM_CTX,
        maxTokens: 96,
        temperature: 0.42,
        timeoutMs: 55000,
      })
    : await callChatLLM(messages, {
        model: voiceModel,
        pipeline: scenario.aiPipeline,
        numCtx: VOICE_NUM_CTX,
        maxTokens: 96,
        temperature: 0.42,
        timeoutMs: 55000,
      });

  if (llmRes) {
    const finalized = finalizeTurnOutput(
      scenario,
      llmRes.text,
      llmRes.provider,
      conductor.uiHint
    );
    const turnLang = detectCustomerTurnLanguage(
      userMessage,
      scenario.spokenLanguage,
      `${scenario.systemPrompt}\n${scenario.description}`
    );
    const { healedReply, detectedMistakes } = inspectAndHealTurn({
      scenario,
      transcript,
      userMessage,
      rawReply: finalized.reply,
      isHindiTurn: turnLang.mode === "hinglish" || turnLang.mode === "hindi-devanagari",
    });

    void recordTurnLearning({
      scenarioId: scenario.id,
      userMessage,
      assistantReply: healedReply,
      detectedMistakes,
    });

    return {
      ...finalized,
      reply: healedReply,
    };
  }

  // Emergency fallback only when every configured LLM provider (Gemini / OpenAI / Local Ollama) is offline
  const lower = userMessage.trim().toLowerCase();
  const turnLang = detectCustomerTurnLanguage(userMessage, scenario.spokenLanguage);
  if (turnLang.mode === "hindi-devanagari" || turnLang.mode === "hinglish") {
    const hiReply = matchedRule
      ? interpolateVariables(matchedRule.response, variables)
      : `Ji bilkul, main ${scenario.personaName} aapki madad ke liye hoon. ${scenario.title} ke baare mein aap kis detail, eligibility ya benefits ke baare mein jaanna chahenge?`;
    if (onDelta) onDelta(hiReply);
    return finalizeTurnOutput(scenario, hiReply, "offline-fallback", conductor.uiHint);
  }
  const knowledgeSnippet = (
    scenario.knowledgeNotes?.trim() ||
    scenario.overview?.trim() ||
    scenario.description?.trim() ||
    scenario.goal
  ).slice(0, 220);

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|namaste)\b/.test(lower)) {
    return {
      provider: "fallback",
      reply: `Hi there! I'm ${scenario.personaName}. Glad we connected—what would you like to dive into first?`,
    };
  }
  if (/(tell me|about|explain|how does|what is|scheme|plan|feature|work|details)/.test(lower)) {
    return {
      provider: "fallback",
      reply: `Sure—${knowledgeSnippet} Would you like me to walk through the eligibility details, expected returns, or how it fits your specific situation?`,
    };
  }
  if (/(price|cost|budget|expensive|discount|rate|fee|interest|salary|comp|equity)/.test(lower)) {
    return {
      provider: "fallback",
      reply: `Good question on the numbers. We structure pricing and returns around measurable outcomes—what range or target are you working with right now?`,
    };
  }
  if (lower.length <= 12) {
    return {
      provider: "fallback",
      reply: `Got it. Go ahead—tell me a bit more about what you're looking for so I can give you the exact details.`,
    };
  }

  const variedFollowups = [
    `That makes sense. Looking at what you shared, how are you handling that today and what would you like to improve first?`,
    `Okay, I hear you. Where do you feel the biggest bottleneck is right now, so we focus on what actually helps?`,
    `Understood—let's narrow this down. What specific timeline or outcome matters most to you here?`,
  ];
  return {
    provider: "fallback",
    reply: variedFollowups[transcript.length % variedFollowups.length],
  };
}

export async function evaluateSessionTranscript(
  scenario: Scenario,
  transcript: TranscriptTurn[]
): Promise<{
  rubricScores: RubricScore[];
  overallScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
}> {
  const userTurns = transcript.filter((t) => t.speaker === "user");

  if (userTurns.length > 0) {
    const rubricSpec = scenario.rubric
      .map((r) => `- id="${r.id}", name="${r.name}", maxScore=${r.weight}: ${r.description}`)
      .join("\n");
    const convoText = transcript
      .map((t) => `${t.speaker === "user" ? "CALLER" : scenario.personaName}: ${t.text}`)
      .join("\n");

    const llmRes = await callChatLLM(
      [
        {
          role: "system",
          content:
            "You are a strict, fair conversation coach evaluating a roleplay transcript against a weighted rubric. Return ONLY valid JSON with keys: summary (string), strengths (array of 2-3 strings), improvements (array of 2-3 strings), and scores (array of objects with criterionId, score (integer 0..maxScore), feedback (specific reference to what caller actually said)).",
        },
        {
          role: "user",
          content: `Scenario: ${scenario.title}\nGoal: ${scenario.goal}\n\nRubric:\n${rubricSpec}\n\nTranscript:\n${convoText}`,
        },
      ],
      { json: true, maxTokens: 280, temperature: 0.3, timeoutMs: 25000 }
    );

    if (llmRes) {
      try {
        const parsed = JSON.parse(llmRes.text) as {
          summary?: string;
          strengths?: string[];
          improvements?: string[];
          scores?: Array<{ criterionId: string; score: number; feedback: string }>;
        };
        if (Array.isArray(parsed.scores) && parsed.scores.length > 0) {
          const rubricScores: RubricScore[] = scenario.rubric.map((r) => {
            const found = parsed.scores!.find((s) => s.criterionId === r.id);
            const rawScore = Number(found?.score ?? Math.round(r.weight * 0.7));
            const clamped = Math.max(0, Math.min(r.weight, Math.round(rawScore)));
            return {
              criterionId: r.id,
              criterionName: r.name,
              score: clamped,
              maxScore: r.weight,
              feedback:
                found?.feedback?.trim() ||
                `Evaluated based on ${userTurns.length} caller turns.`,
            };
          });
          const overallScore = rubricScores.reduce((acc, s) => acc + s.score, 0);
          return {
            rubricScores,
            overallScore,
            summary:
              parsed.summary?.trim() ||
              `Evaluated ${userTurns.length} caller turns against ${scenario.title}.`,
            strengths: parsed.strengths?.length
              ? parsed.strengths
              : ["Engaged directly with persona questions"],
            improvements: parsed.improvements?.length
              ? parsed.improvements
              : ["Quantify business outcomes earlier"],
          };
        }
      } catch {
        // Fall through to deterministic scoring
      }
    }
  }

  const totalWords = userTurns.reduce(
    (sum, t) => sum + t.text.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  const engagementFactor = Math.min(
    1,
    0.58 + userTurns.length * 0.08 + Math.min(0.18, totalWords / 400)
  );
  const rubricScores: RubricScore[] = scenario.rubric.map((criterion, idx) => {
    const variance = ((idx % 3) - 1) * 0.04;
    const ratio = userTurns.length === 0 ? 0.2 : Math.max(0.45, Math.min(0.96, engagementFactor + variance));
    const score = Math.round(criterion.weight * ratio);
    return {
      criterionId: criterion.id,
      criterionName: criterion.name,
      score,
      maxScore: criterion.weight,
      feedback:
        userTurns.length === 0
          ? "No caller speech recorded yet."
          : `Demonstrated ${criterion.name.toLowerCase()} across ${userTurns.length} turns.`,
    };
  });

  return {
    rubricScores,
    overallScore: rubricScores.reduce((acc, r) => acc + r.score, 0),
    summary:
      userTurns.length === 0
        ? "Session ended before any spoken or typed responses were recorded."
        : `Completed ${userTurns.length} caller turns (${totalWords} words) against ${scenario.personaName}.`,
    strengths:
      userTurns.length > 0
        ? [`Maintained dialogue with ${scenario.personaName}`]
        : ["Reviewed scenario brief"],
    improvements: ["Quantify impact with concrete metrics", "Confirm clear next step"],
  };
}

export async function generateCopilotSuggestion(
  assistantTitle: string,
  systemPrompt: string,
  cueText: string
): Promise<string> {
  const llmRes = await callChatLLM(
    [
      {
        role: "system",
        content: `You are ${assistantTitle}, a real-time invisible meeting copilot. ${systemPrompt} Give ONE crisp, actionable 1-2 sentence talking point the user can say right now.`,
      },
      { role: "user", content: `Other person just said / action requested: "${cueText}"` },
    ],
    { maxTokens: 110, temperature: 0.5 }
  );

  if (llmRes) return llmRes.text;
  return `Acknowledge "${cueText.slice(0, 45)}" calmly, reframe around measurable 30-day ROI, and ask one open discovery question.`;
}

function detectHindiContent(text: string): boolean {
  if (/[\u0900-\u097F]/.test(text)) return true;
  const matches = text.match(
    /\b(namaste|namaskar|aap|aapke|aapko|hum|humare|hamare|apne|apni|baare|bataiye|yojana|khata|byaj|madad|dhanyavaad|shukriya|kripya|kyon|kya|haan|nahi|rahi|raha|hoon|hain|karna|karke|karo|samjhana|samjhao|jaankari|taraf|chahiye|chahunga|chahungi|behtar|samjhe)\b/gi
  );
  return (matches?.length ?? 0) >= 2;
}

const VALID_SCENARIO_CATEGORIES: ScenarioCategory[] = [
  "Default",
  "Sales",
  "Hiring",
  "Coaching",
  "Product Manager",
  "Software Engineer",
  "Leadership",
  "MBA",
  "General",
];

function normalizeScenarioCategory(
  raw?: string | null,
  fallbackText = ""
): ScenarioCategory {
  if (raw) {
    const trimmed = raw.trim();
    const exact = VALID_SCENARIO_CATEGORIES.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) return exact;
  }
  return inferCategory(`${raw ?? ""} ${fallbackText}`);
}

function buildDefaultRubric(): Scenario["rubric"] {
  return [
    { id: "r1", name: "Opening & Rapport", description: "Greets warmly and clearly states purpose", weight: 25 },
    { id: "r2", name: "Scheme & Fact Accuracy", description: "Shares accurate terms, benefits, and eligibility", weight: 25 },
    { id: "r3", name: "Query & Objection Handling", description: "Answers caller questions calmly and concisely", weight: 25 },
    { id: "r4", name: "Goal & Next-Step Close", description: "Confirms concrete callback, KYC, or follow-up", weight: 25 },
  ];
}

function buildDefaultStages(topic: string, isHindi: boolean): NonNullable<Scenario["stages"]> {
  return [
    {
      id: "st-1",
      title: "Opening & Greeting",
      objective: isHindi
        ? `Greet warmly, introduce self, and confirm 2 minutes for ${topic}`
        : `Greet caller warmly and introduce ${topic}`,
    },
    {
      id: "st-2",
      title: "Scheme Pitch & Benefits",
      objective: `Explain core benefits, eligibility, and key facts of ${topic}`,
    },
    {
      id: "st-3",
      title: "Q&A & Confirmation",
      objective: "Resolve customer doubts and confirm callback, KYC, or next step",
    },
  ];
}

function extractScriptVariables(scriptText: string): string[] {
  const vars = new Set<string>();
  for (const match of scriptText.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)) {
    const key = match[1]?.trim();
    if (key) vars.add(key);
  }
  for (const match of scriptText.matchAll(/\[([A-Za-z][A-Za-z0-9 _-]{1,28})\]/g)) {
    const raw = match[1]?.trim();
    if (!raw || /^(pause|end|hold|music|laugh|sigh|note)$/i.test(raw)) continue;
    vars.add(raw.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
  }
  return Array.from(vars).slice(0, 8);
}

function extractFirstAgentOpening(scriptText: string): string | null {
  const labeledMatch =
    scriptText.match(
      /(?:Opening\s*Line|First\s*Line|Opening)\s*:\s*["“]?([^\n]+(?:\n(?![#*A-Za-z ]{2,20}:)[^\n]+){0,2})["”]?/i
    ) ||
    scriptText.match(
      /\*\*(?:AI VOICE ASSISTANT|AI ASSISTANT|VOICE AGENT|AGENT|ASSISTANT|BOT|EXECUTIVE|REP)\s*:?\*\*\s*([^\n]+(?:\n(?!\*\*(?:CUSTOMER|USER|CALLER|CLIENT)|#)[^\n]+){0,3})/i
    ) ||
    scriptText.match(
      /^(?:AI VOICE ASSISTANT|AI ASSISTANT|VOICE AGENT|AGENT|ASSISTANT|BOT)\s*:\s*([^\n]+(?:\n(?!(?:CUSTOMER|USER|CALLER|CLIENT)\s*:|#)[^\n]+){0,3})/im
    );

  if (labeledMatch?.[1]) {
    const cleaned = labeledMatch[1]
      .replace(/^["“]+|["”]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 10) return trimToCleanSentence(cleaned.slice(0, 340));
  }

  // Fallback for prose scripts: take the spoken pitch before conditional ("If the customer...") branches
  const beforeBranches = scriptText
    .split(/\b(?:If\s+the\s+(?:customer|caller|user|client)|Customer\s*:|\*\*CUSTOMER)/i)[0]
    ?.trim();
  const lines = (beforeBranches || scriptText)
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, "").trim())
    .filter((l) => l.length >= 15 && !/^(title|campaign|scheme|goal|description|role|persona)\s*:/i.test(l));

  const greetingLine = lines.find(
    (l) =>
      /\b(?:namaste|namaskar|hello|hi|good morning|good afternoon|good evening)\b/i.test(l) &&
      !/\b(?:support karein|use karein|na karein|kar sakte hain|baare mein\s+information|instructions)\b/i.test(
        l
      )
  );
  if (greetingLine) {
    const cleanGreeting = greetingLine.replace(/^["“]+|["”]+$/g, "").replace(/\s+/g, " ").trim();
    if (cleanGreeting.length <= 360) return trimToCleanSentence(cleanGreeting);
    return trimToCleanSentence(cleanGreeting.slice(0, 360));
  }
  return null;
}

function extractPersonaFromScript(
  scriptText: string,
  isHindi: boolean,
  current: Partial<Scenario>
): { personaName: string; personaRole: string } {
  const nonPersonWords = new Set([
    "assistant",
    "ai",
    "agent",
    "bank",
    "calling",
    "speaking",
    "here",
    "ready",
    "happy",
    "from",
    "your",
    "today",
    "fixed",
    "deposit",
    "scheme",
  ]);

  const explicitName = scriptText.match(
    /(?:AI\s*Persona(?:\s*Name)?|Persona\s*Name|Agent\s*Name)\s*:\s*([^\n,;]+)/i
  )?.[1]?.trim();

  const introPatterns = [
    /(?:My name is|I am|I'm|This is|Mera naam)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)(?=\s*(?:,|!|\.|and\b|from\b|at\b|calling\b|speaking\b|hai\b))/i,
    /\b(?:Aap|You are)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)(?=\s*(?:hain\b|,|!|\.|a\b|an\b|from\b|ek\b))/i,
    /\bintroduction\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)(?=\s*(?:,|!|\.|bank\b|ke\b|as\b|from\b))/i,
    /Main\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)\s+(?:bol rah[ai]|speaking|calling|ki taraf se)/i,
  ];
  let introName: string | undefined;
  for (const pat of introPatterns) {
    const candidate = scriptText.match(pat)?.[1]?.trim();
    if (candidate && !nonPersonWords.has(candidate.toLowerCase())) {
      introName = candidate;
      break;
    }
  }

  const explicitRole = scriptText.match(
    /(?:Persona\s*Role(?:\s*\/\s*Title)?|Agent\s*Role|Role\s*\/\s*Title|Role)\s*:\s*([^\n]+)/i
  )?.[1]?.trim();

  const amRoleMatch = scriptText.match(
    /\bI\s+am\s+(?:an?\s+)?([A-Za-z][A-Za-z ]{2,30}?)(?:\s+(?:from|at|with|of)\s+([A-Z][A-Za-z0-9 &.]{2,35}?))?(?=[.!?\n]|$)/i
  );
  const formattedAmRole = amRoleMatch?.[1]
    ? (() => {
        const rawRole = amRoleMatch[1]
          .trim()
          .replace(/\bai\b/gi, "AI")
          .replace(/\b([a-z])/g, (_, ch: string) => ch.toUpperCase());
        const org = amRoleMatch[2]?.trim();
        return org ? `${rawRole} · ${org}` : rawRole;
      })()
    : undefined;

  const roleMatch = scriptText.match(
    /\b((?:Senior\s+)?Bank(?:ing)?\s+(?:Relationship\s+)?(?:Executive|Advisor|Assistant|Representative)|Relationship\s+Executive|Loan\s+Advisor|Insurance\s+Advisor|Customer\s+(?:Care|Support|Relationship)\s+Executive|Sales\s+(?:Representative|Executive|Specialist)|AI\s+Voice\s+Assistant|AI\s+Assistant)\b/i
  )?.[1]?.trim();

  const personaName =
    explicitName ||
    introName ||
    (current.personaName?.trim() && current.personaName !== "Alex Mercer"
      ? current.personaName.trim()
      : undefined) ||
    (isHindi ? "Priya Sharma" : "Jordan Hayes");

  const personaRole =
    explicitRole ||
    formattedAmRole ||
    roleMatch ||
    current.personaRole?.trim() ||
    (isHindi ? "Campaign Voice Executive" : "AI Campaign Specialist");

  return { personaName, personaRole };
}

export function resolveScenarioFromInstructions(body: Partial<Scenario>): {
  personaName: string;
  personaRole: string;
  openingLine: string;
  spokenLanguage: string;
  transcriptionLanguage: string;
} {
  const combined = [
    body.systemPrompt ?? "",
    body.description ?? "",
    body.instructions ?? "",
    body.knowledgeNotes ?? "",
    body.title ?? "",
  ].join("\n");
  const isHindi =
    body.spokenLanguage === "hi-IN" ||
    detectHindiContent(combined) ||
    /\b(hindi|hinglish)\b/i.test(combined);
  const { personaName, personaRole } = extractPersonaFromScript(combined, isHindi, body);
  const explicitOpening = extractFirstAgentOpening(combined);

  const spokenLanguage = isHindi
    ? body.spokenLanguage && body.spokenLanguage !== "en-US"
      ? body.spokenLanguage
      : "hi-IN"
    : body.spokenLanguage || "en-US";
  const transcriptionLanguage =
    body.transcriptionLanguage && body.transcriptionLanguage !== "auto"
      ? body.transcriptionLanguage
      : isHindi
        ? "hi-IN"
        : "auto";

  const cleanTopic =
    body.title?.trim().replace(/\s+agent$/i, "").trim() || "hamari nayi banking scheme";
  const defaultOpening = isHindi
    ? `Namaste ji! Main ${personaName} bol rahi hoon${personaRole ? `, ${personaRole}` : ""}. Main aapko ${cleanTopic} ke baare mein jaankari dene ke liye call kar rahi hoon—kya abhi aapke paas do minute hain?`
    : `Hello! This is ${personaName}${personaRole ? `, ${personaRole}` : ""}. I'm reaching out regarding ${cleanTopic}—how can I assist you today?`;

  const rawOpening = body.openingLine?.trim();
  const isOldAlexDefault =
    rawOpening && /alex mercer|ready whenever you are/i.test(rawOpening) && personaName !== "Alex Mercer";

  return {
    personaName,
    personaRole,
    openingLine:
      rawOpening && !isOldAlexDefault
        ? rawOpening
        : explicitOpening || defaultOpening,
    spokenLanguage,
    transcriptionLanguage,
  };
}

function extractSchemeTopic(rawPrompt: string, currentTitle?: string): string {
  const heading =
    rawPrompt.match(/^#\s+(.+)$/m)?.[1]?.trim() ||
    rawPrompt.match(/^(?:Title|Campaign|Scheme|Product)\s*:\s*(.+)$/im)?.[1]?.trim();
  if (heading) return heading.slice(0, 80);

  const aboutTopic = rawPrompt.match(
    /(?:tell you about|talk about|regarding|calling about|introducing|explain(?:ing)?)\s+(?:our|the|this|a|an)?\s*([A-Z][A-Za-z0-9 &+-]{2,48}?)(?=[.!?,;\n]|$)/i
  )?.[1]?.trim();
  if (aboutTopic && aboutTopic.length >= 4) {
    return aboutTopic.slice(0, 80);
  }

  const namedScheme = rawPrompt.match(
    /\b([A-Z][A-Za-z0-9 &+-]{2,35}\s+(?:Scheme|Plan|Account|Policy|Yojana|Loan|Deposit|Program|Campaign|Card|Offer))\b/
  )?.[1]?.trim();
  if (namedScheme) {
    return namedScheme.slice(0, 80);
  }

  const strippedGreeting = rawPrompt
    .replace(
      /^(?:Hello|Hi|Hey|Namaste|Namaskar|Good\s+(?:morning|afternoon|evening))[!.,\s]+/i,
      ""
    )
    .trim();

  const firstUsefulLine = strippedGreeting
    .split(/\r?\n/)
    .map((l) => l.replace(/^[*#\s-]+/, "").trim())
    .find(
      (l) =>
        l.length >= 6 &&
        !/^(AI VOICE ASSISTANT|CUSTOMER|AGENT|USER|ASSISTANT)\s*:?$/i.test(l)
    );
  if (firstUsefulLine) {
    return firstUsefulLine.split(/[।.!?]/)[0].trim().slice(0, 72) || currentTitle || "Custom Script Campaign";
  }
  return currentTitle?.trim() || "Custom Script Campaign";
}

function buildDeterministicScriptPatch(
  rawPrompt: string,
  current: Partial<Scenario>,
  isHindi: boolean,
  forceScriptLanguage = false
): Partial<Scenario> {
  const title = extractSchemeTopic(rawPrompt, current.title);
  const category = normalizeScenarioCategory(
    current.category && current.category !== "General" ? current.category : undefined,
    `${title} ${rawPrompt}`
  );
  const { personaName, personaRole } = extractPersonaFromScript(rawPrompt, isHindi, current);
  const extractedOpening = extractFirstAgentOpening(rawPrompt);
  const spokenLanguage = isHindi
    ? "hi-IN"
    : forceScriptLanguage
      ? "en-US"
      : current.spokenLanguage || "en-US";
  const transcriptionLanguage = isHindi
    ? "hi-IN"
    : forceScriptLanguage
      ? "auto"
      : current.transcriptionLanguage || "auto";
  const variables = extractScriptVariables(rawPrompt);

  const openingLine =
    extractedOpening ||
    current.openingLine?.trim() ||
    (isHindi
      ? `Namaskar ji! Main ${personaName} bol rahi hoon. Hum aapko ${title} ke baare mein jaankari dene ke liye call kar rahe hain—kya abhi aapke paas 2 minute hain?`
      : `Hi! This is ${personaName}. I'm calling to share quick details about ${title}—do you have two minutes right now?`);

  const description = isHindi
    ? `${title} ke baare mein customers ko call karke key benefits, eligibility aur special offers explain karne wala AI voice campaign.`
    : `Voice AI assistant presenting ${title}, answering caller questions accurately from verified details, and guiding interested customers to the next step.`;

  const instructions = isHindi
    ? `Aap ${title} ke customer hain. Voice assistant aapko scheme aur benefits ke baare mein batayegi.\n- Hindi/Hinglish mein naturally baat karein.\n- Apne sawaal poochein: benefits, eligibility, rates, ya apply karne ka process.`
    : `You are speaking with our AI Voice Assistant about ${title}.\n- Ask naturally about benefits, eligibility, terms, or next steps.\n- Share only relevant questions and never share sensitive OTP, PIN, or CVV details.`;

  const goal = isHindi
    ? `${title} ke key benefits aur eligibility samjhana, caller ke sawalon ka jawab dena, aur callback/KYC ya next step confirm karna.`
    : `Explain ${title}, address customer questions on terms and rates using verified script details, and guide interested callers to apply or visit the official channel.`;

  const systemPrompt = [
    `## CONTEXT`,
    `You are ${personaName}, ${personaRole}.`,
    `Represent "${title}" accurately using ONLY the verified campaign details and script rules.`,
    `Never invent undisclosed interest rates, fees, dates, or policies not listed here.`,
    isHindi
      ? "Speak naturally in polite conversational Hindi/Hinglish matching the script, keeping each response short (1-2 clear sentences)."
      : "Speak naturally in clear English matching the script, keeping each response concise (1-2 clear sentences).",
  ].join("\n");

  return {
    title,
    category,
    personaName,
    personaRole,
    description,
    instructions,
    goal,
    openingLine,
    systemPrompt,
    knowledgeNotes: rawPrompt.slice(0, 4000),
    spokenLanguage,
    transcriptionLanguage,
    ...(variables.length > 0 ? { variables } : {}),
    stages:
      current.stages && current.stages.length > 0
        ? current.stages
        : buildDefaultStages(title, isHindi),
    rubric:
      current.rubric && current.rubric.length > 0
        ? current.rubric
        : buildDefaultRubric(),
  };
}

export async function runScenarioAgentTurn(params: {
  prompt: string;
  scenario: Partial<Scenario>;
  flashMode?: boolean;
  deepResearch?: boolean;
}): Promise<{
  assistantMessage: string;
  scenarioPatch: Partial<Scenario>;
}> {
  const rawPrompt = params.prompt.trim();
  const current = params.scenario;
  const lineCount = rawPrompt.split(/\r?\n/).filter((l) => l.trim()).length;
  const looksLikePastedScript =
    /\*\*(?:AI VOICE ASSISTANT|AGENT|CUSTOMER|USER|ASSISTANT|BOT)\s*:?\*\*|^(?:#|AI VOICE ASSISTANT|AI|AGENT|CUSTOMER|OPENING|SCRIPT|SCHEME|CAMPAIGN)\s*[:#]/im.test(
      rawPrompt
    ) ||
    rawPrompt.length > 180 ||
    (lineCount >= 3 && rawPrompt.length > 80) ||
    /\b(paste|use this script|ye script|meri script|isi script|fill|bhar do|script ke mutabik)\b/i.test(
      rawPrompt
    );

  const isHindi =
    detectHindiContent(rawPrompt) || /\b(hindi|hinglish)\b/i.test(rawPrompt);

  // 1. If user pasted a full script or detailed scheme doc, extract & auto-fill ALL studio fields
  if (looksLikePastedScript) {
    const scriptIsHindi = detectHindiContent(rawPrompt);
    const baseline = buildDeterministicScriptPatch(rawPrompt, current, scriptIsHindi, true);
    const extractedExplicitOpening = extractFirstAgentOpening(rawPrompt);

    const llmExtract = await callChatLLM(
      [
        {
          role: "system",
          content: `You extract structured AI Voice Agent configuration fields from a user's pasted call script or campaign/scheme brief.
Return ONLY valid JSON with these keys:
{
  "title": "Concise Scenario Title (3-7 words)",
  "category": "One of: Default, Sales, Hiring, Coaching, Product Manager, Software Engineer, Leadership, MBA, General",
  "personaName": "AI Persona Name mentioned in the script or realistic fitting name",
  "personaRole": "AI Persona Role / Title (e.g. AI Assistant · ABC Bank)",
  "description": "1-2 sentence Public Description of what this voice agent does",
  "instructions": "User Instructions explaining to the customer/user what to do in this session (2-3 crisp bullets)",
  "goal": "Clear 1-sentence User Session Goal / target call outcome",
  "openingLine": "The EXACT first spoken line the AI assistant says from the script",
  "systemPrompt": "Structured AI Instructions (## CONTEXT, tone, anti-hallucination rules, call flow)",
  "spokenLanguage": "${scriptIsHindi ? "hi-IN" : "en-US"}",
  "variables": ["optional_placeholder_names_if_any"],
  "stages": [
    { "id": "st-1", "title": "Stage 1 title", "objective": "Stage 1 objective" },
    { "id": "st-2", "title": "Stage 2 title", "objective": "Stage 2 objective" },
    { "id": "st-3", "title": "Stage 3 title", "objective": "Stage 3 objective" }
  ]
}
Important: Strictly preserve the script's language (${scriptIsHindi ? "Hindi/Hinglish" : "English"}) for ALL fields.`,
        },
        {
          role: "user",
          content: `Pasted Script / Campaign:\n${rawPrompt.slice(0, 3200)}`,
        },
      ],
      {
        model: OLLAMA_MODEL,
        numCtx: 2048,
        json: true,
        maxTokens: 560,
        temperature: 0.2,
        timeoutMs: 22000,
      }
    );

    let extracted: Partial<Scenario> = {};
    if (llmExtract) {
      try {
        const parsed = JSON.parse(llmExtract.text) as {
          title?: string;
          category?: string;
          personaName?: string;
          personaRole?: string;
          description?: string;
          instructions?: string;
          goal?: string;
          openingLine?: string;
          systemPrompt?: string;
          spokenLanguage?: string;
          variables?: string[];
          stages?: Array<{ id?: string; title?: string; objective?: string }>;
        };
        const cleanStr = (v?: string) =>
          typeof v === "string" && v.trim().length >= 3 ? v.trim() : undefined;

        extracted = {
          ...(cleanStr(parsed.title) ? { title: cleanStr(parsed.title)!.slice(0, 90) } : {}),
          ...(parsed.category
            ? { category: normalizeScenarioCategory(parsed.category, rawPrompt) }
            : {}),
          ...(cleanStr(parsed.personaName) ? { personaName: cleanStr(parsed.personaName) } : {}),
          ...(cleanStr(parsed.personaRole) ? { personaRole: cleanStr(parsed.personaRole) } : {}),
          ...(cleanStr(parsed.description) ? { description: cleanStr(parsed.description) } : {}),
          ...(cleanStr(parsed.instructions) ? { instructions: cleanStr(parsed.instructions) } : {}),
          ...(cleanStr(parsed.goal) ? { goal: cleanStr(parsed.goal) } : {}),
          ...(cleanStr(parsed.systemPrompt) ? { systemPrompt: cleanStr(parsed.systemPrompt) } : {}),
          ...(cleanStr(parsed.openingLine) ? { openingLine: cleanStr(parsed.openingLine) } : {}),
          spokenLanguage: scriptIsHindi ? "hi-IN" : "en-US",
          transcriptionLanguage: scriptIsHindi ? "hi-IN" : "auto",
          ...(Array.isArray(parsed.variables) && parsed.variables.length > 0
            ? {
                variables: parsed.variables
                  .map((v) => String(v).trim())
                  .filter(Boolean)
                  .slice(0, 8),
              }
            : {}),
          ...(Array.isArray(parsed.stages) && parsed.stages.length > 0
            ? {
                stages: parsed.stages
                  .filter((st) => st?.title && st?.objective)
                  .slice(0, 5)
                  .map((st, idx) => ({
                    id: st.id || `st-${idx + 1}`,
                    title: String(st.title).trim(),
                    objective: String(st.objective).trim(),
                  })),
              }
            : {}),
        };
      } catch {
        // Use deterministic baseline when JSON parsing fails
      }
    }

    const patch: Partial<Scenario> = {
      ...baseline,
      ...extracted,
      spokenLanguage: scriptIsHindi ? "hi-IN" : "en-US",
      transcriptionLanguage: scriptIsHindi ? "hi-IN" : "auto",
      // Keep verbatim script opening line when explicitly tagged in the pasted script
      openingLine:
        extractedExplicitOpening ||
        extracted.openingLine ||
        baseline.openingLine,
      // Always preserve the full pasted scheme/script facts for Live Preview voice AI
      knowledgeNotes: rawPrompt.slice(0, 4000),
    };

    const summaryCard = [
      `### Auto-Filled Studio Fields`,
      `- **Title:** ${patch.title}`,
      `- **Category:** ${patch.category}`,
      `- **Persona:** ${patch.personaName} (${patch.personaRole})`,
      `- **Public Description:** ${patch.description}`,
      `- **User Instructions:** ${patch.instructions}`,
      `- **Opening Line:** ${patch.openingLine}`,
      `- **User Session Goal:** ${patch.goal}`,
      `- **Spoken Language:** ${patch.spokenLanguage === "hi-IN" ? "Hindi (India)" : patch.spokenLanguage}`,
    ].join("\n");

    const previewBody = rawPrompt.startsWith("#")
      ? `${rawPrompt}\n\n---\n${summaryCard}`
      : `# ${patch.title}\n\n${rawPrompt}\n\n---\n${summaryCard}`;

    return {
      assistantMessage: previewBody,
      scenarioPatch: patch,
    };
  }

  // 2. Otherwise generate a fresh conversational script + structured scenario patch using LLM
  const targetModel = params.flashMode ? OLLAMA_VOICE_MODEL : OLLAMA_MODEL;
  const maxTokens = params.deepResearch ? 540 : 420;

  const llmRes = await callChatLLM(
    [
      {
        role: "system",
        content: `You are Voxdeskk Scenario Agent Builder. The user describes a scheme, product, or calling workflow. Return ONLY valid JSON with:
{
  "script": "Full formatted dialogue script starting with '# Title\\n\\n**AI VOICE ASSISTANT:** ...\\n\\n**CUSTOMER:** ...\\n\\n**AI VOICE ASSISTANT:** ...'",
  "title": "Short scenario title",
  "category": "One of: Default, Sales, Hiring, Coaching, Product Manager, Software Engineer, Leadership, MBA, General",
  "personaName": "Realistic name",
  "personaRole": "Role title",
  "description": "1 sentence Public Description",
  "instructions": "2-3 bullet User Instructions explaining what the caller/user should do",
  "goal": "Clear User Session Goal",
  "spokenLanguage": "${isHindi ? "hi-IN" : current.spokenLanguage || "en-US"}",
  "openingLine": "Exact first line the AI speaks on the call",
  "systemPrompt": "Structured AI Instructions (## CONTEXT, tone, rules, and boundaries)",
  "knowledgeNotes": "Concise bullet facts about the scheme, eligibility, benefits, fees, and objections"
}
${isHindi ? "Write the dialogue script and openingLine in natural conversational Hindi/Hinglish (e.g. Namaskar ji! Main Priya bol rahi hoon...)." : ""}`,
      },
      {
        role: "user",
        content: `Current scenario: ${current.title || "New Agent"} (${current.personaName || "Assistant"}).\nUser request: ${rawPrompt}`,
      },
    ],
    {
      model: targetModel,
      numCtx: 1024,
      json: true,
      maxTokens,
      temperature: 0.55,
      timeoutMs: 30000,
    }
  );

  if (llmRes) {
    try {
      const parsed = JSON.parse(llmRes.text) as {
        script?: string;
        title?: string;
        category?: string;
        personaName?: string;
        personaRole?: string;
        description?: string;
        instructions?: string;
        goal?: string;
        spokenLanguage?: string;
        openingLine?: string;
        systemPrompt?: string;
        knowledgeNotes?: string;
      };
      if (parsed.script || parsed.systemPrompt) {
        const spokenLang =
          parsed.spokenLanguage || (isHindi ? "hi-IN" : current.spokenLanguage || "en-US");
        const resolvedTitle = parsed.title || current.title || rawPrompt.slice(0, 72);
        const patch: Partial<Scenario> = {
          title: resolvedTitle,
          category: normalizeScenarioCategory(parsed.category, `${resolvedTitle} ${rawPrompt}`),
          ...(parsed.personaName ? { personaName: parsed.personaName } : {}),
          ...(parsed.personaRole ? { personaRole: parsed.personaRole } : {}),
          ...(parsed.description ? { description: parsed.description } : {}),
          ...(parsed.instructions ? { instructions: parsed.instructions } : {}),
          ...(parsed.goal ? { goal: parsed.goal } : {}),
          ...(parsed.openingLine ? { openingLine: parsed.openingLine } : {}),
          ...(parsed.systemPrompt ? { systemPrompt: parsed.systemPrompt } : {}),
          ...(parsed.knowledgeNotes ? { knowledgeNotes: parsed.knowledgeNotes } : {}),
          spokenLanguage: spokenLang,
          transcriptionLanguage:
            spokenLang === "hi-IN" ? "hi-IN" : current.transcriptionLanguage || "auto",
          stages:
            current.stages && current.stages.length > 0
              ? current.stages
              : buildDefaultStages(resolvedTitle, spokenLang === "hi-IN"),
          rubric:
            current.rubric && current.rubric.length > 0
              ? current.rubric
              : buildDefaultRubric(),
        };
        return {
          assistantMessage:
            parsed.script?.trim() ||
            `# ${patch.title}\n\n**AI VOICE ASSISTANT:**\n${patch.openingLine}\n\n✓ All studio fields updated from your scheme.`,
          scenarioPatch: patch,
        };
      }
    } catch {
      // Fall through to deterministic structured script
    }
  }

  // Deterministic rich script fallback
  const fallbackPatch = buildDeterministicScriptPatch(rawPrompt, current, isHindi);
  const scriptText = isHindi
    ? `# ${fallbackPatch.title} — AI Voice Script\n\n**AI VOICE ASSISTANT:**\n${fallbackPatch.openingLine}\n\n**CUSTOMER:**\nHaan ji, bataiye kya details hain?\n\n**AI VOICE ASSISTANT:**\nBahut dhanyavaad ji! ${fallbackPatch.title} ke antargat aapko transparent benefits, easy process aur full support milta hai. Kya main aapki requirement ke hisab se best option samjhaoon?`
    : `# ${fallbackPatch.title} — AI Voice Script\n\n**AI VOICE ASSISTANT:**\n${fallbackPatch.openingLine}\n\n**CUSTOMER:**\nSure, tell me how it works.\n\n**AI VOICE ASSISTANT:**\nThanks! With ${fallbackPatch.title}, we focus on measurable outcomes, transparent terms, and quick onboarding. What matters most to you right now?`;

  return {
    assistantMessage: scriptText,
    scenarioPatch: {
      ...fallbackPatch,
      knowledgeNotes: `Scheme / Request Context: ${rawPrompt}\n\nSample Dialogue:\n${scriptText}`,
    },
  };
}
