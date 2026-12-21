import { readStore, updateStore } from "./store";
import type {
  LearningMistakeRecord,
  Scenario,
  ScenarioLearningProfile,
  SessionRecord,
  TranscriptTurn,
} from "./types";

function emptyProfile(scenarioId: string): ScenarioLearningProfile {
  return {
    scenarioId,
    version: 1,
    totalCallsAnalyzed: 0,
    mistakesFixedCount: 0,
    learnedLessons: [],
    mistakes: [],
    exemplars: [],
    qualityHistory: [],
    updatedAt: new Date().toISOString(),
  };
}

function addUniqueLesson(profile: ScenarioLearningProfile, lesson: string): boolean {
  const clean = lesson.trim();
  if (!clean) return false;
  const normalized = clean.toLowerCase();
  if (profile.learnedLessons.some((l) => l.toLowerCase() === normalized)) {
    return false;
  }
  profile.learnedLessons.unshift(clean);
  if (profile.learnedLessons.length > 10) {
    profile.learnedLessons = profile.learnedLessons.slice(0, 10);
  }
  return true;
}

function isFemalePersona(personaName: string, systemPrompt: string): boolean {
  const lower = `${personaName} ${systemPrompt}`.toLowerCase();
  if (/\b(priya|neha|ananya|pooja|kavita|riya|sunita|sneha|meera|divya|karti hain|rahi hoon|bol rahi|karungi|female)\b/.test(lower)) {
    return true;
  }
  return false;
}

function collapseDegenerateRepetition(text: string): {
  cleaned: string;
  hadLoop: boolean;
} {
  let out = text.replace(/\s+/g, " ").trim();
  let hadLoop = false;

  // Collapse any consecutive 1-4 word phrase repeated 2+ times ("aapke paas aapke paas aapke paas")
  const phraseLoop = /\b([a-zA-Z\u0900-\u097F']+(?:\s+[a-zA-Z\u0900-\u097F']+){0,3})(?:\s+\1){1,}/gi;
  for (let pass = 0; pass < 3; pass++) {
    const next = out.replace(phraseLoop, (match, unit: string) => {
      hadLoop = true;
      return unit;
    });
    if (next === out) break;
    out = next;
  }

  // If the sentence still contains excessive single bigram repeats (>3 occurrences), truncate before repeat starts
  const words = out.split(/\s+/);
  const bigramCounts = new Map<string, number>();
  const kept: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (i > 0) {
      const bg = `${words[i - 1].toLowerCase()} ${w.toLowerCase()}`;
      const count = (bigramCounts.get(bg) ?? 0) + 1;
      bigramCounts.set(bg, count);
      if (count >= 3) {
        hadLoop = true;
        break;
      }
    }
    kept.push(w);
  }
  if (kept.length >= 4 && kept.length < words.length) {
    out = kept.join(" ").replace(/[,;:\-]+$/, "").trim();
    if (!/[.!?।]$/.test(out)) out = `${out}.`;
  }

  return { cleaned: out, hadLoop };
}

export function isClosingCue(userMessage: string): boolean {
  const lower = userMessage.trim().toLowerCase();
  return /\b(koe doubt nahe|koi doubt nahi|no doubt|no doubts|no question|no questions|no more questions|nahi its ok|nahe its ok|bas itna hi|that'?s all|nothing else|goodbye|bye|thank you so much|dhanyavaad|ok bye|theek hai bye)\b/i.test(
    lower
  );
}

export function isAffirmativeCue(userMessage: string): boolean {
  const lower = userMessage.trim().toLowerCase();
  return /^(yes|yeah|yep|sure|haan|hn|ha|haan ji|hn ji|hanji|ok|okay|theek hai|thik hai|batao|bataiye|tell me|go ahead|ji|ji bilkul|zaroor)([.!?\s]*)$/i.test(
    lower
  );
}

export function isRateOrFeeQuery(userMessage: string): boolean {
  return /\b(interest|rate|rates|percent|percentage|%|fee|fees|charge|charges|byaj|return|returns|kitna milega)\b/i.test(
    userMessage
  );
}

export function inspectAndHealTurn(params: {
  scenario: Scenario;
  transcript: TranscriptTurn[];
  userMessage: string;
  rawReply: string;
  isHindiTurn: boolean;
}): {
  healedReply: string;
  detectedMistakes: Array<Omit<LearningMistakeRecord, "id" | "detectedAt">>;
} {
  const { scenario, transcript, userMessage, rawReply, isHindiTurn } = params;
  const detectedMistakes: Array<Omit<LearningMistakeRecord, "id" | "detectedAt">> = [];
  let reply = rawReply.trim();
  const persona = scenario.personaName?.trim() || (isHindiTurn ? "Priya Sharma" : "AI Assistant");
  const female = isFemalePersona(persona, scenario.systemPrompt);

  // 1. Token / Phrase Loop Detection & Repair ("aapke paas aapke paas...")
  const { cleaned, hadLoop } = collapseDegenerateRepetition(reply);
  if (hadLoop) {
    detectedMistakes.push({
      category: "phrase_repetition",
      badReply: rawReply.slice(0, 180),
      lesson:
        "Never repeat words or phrases like 'aapke paas' or loop sentences; keep every response crisp and concise.",
    });
    reply = cleaned;
  }

  // 2. Female Persona Grammar Correction ("sakta hoon" -> "sakti hoon")
  if (female && /\bsakta hoon\b/i.test(reply)) {
    reply = reply
      .replace(/\bkar sakta hoon\b/gi, "kar sakti hoon")
      .replace(/\bsakta hoon\b/gi, "sakti hoon")
      .replace(/\bkarunga\b/gi, "karungi")
      .replace(/\bdunga\b/gi, "dungi");
    detectedMistakes.push({
      category: "gender_mismatch",
      badReply: rawReply.slice(0, 160),
      lesson: `Maintain consistent female Hindi grammar as ${persona} ('sakti hoon', 'bata rahi hoon', 'karungi').`,
    });
  }

  // 3. Unasked Rate Disclaimer Guardrail (caller said "yes" / "ok", NOT asking about interest rate!)
  const mentionsRatePolicy =
    /\b(exact rate|interest rate|current policy par depend|official website ya branch par confirm)\b/i.test(
      reply
    );
  if (mentionsRatePolicy && !isRateOrFeeQuery(userMessage)) {
    detectedMistakes.push({
      category: "off_topic_disclaimer",
      badReply: rawReply.slice(0, 160),
      lesson:
        "When customer says 'yes' or agrees to hear about the scheme, directly explain scheme benefits & overview instead of giving an unasked interest-rate disclaimer.",
    });
    const lastAssistant = [...transcript].reverse().find((t) => t.speaker === "assistant")?.text ?? "";
    const topic = scenario.title?.replace(/\s+agent$/i, "").trim() || "nayi bank scheme";
    if (isHindiTurn) {
      if (/features|eligibility|benefits/i.test(lastAssistant) || isAffirmativeCue(userMessage)) {
        reply = `Ji bilkul! Hamari ${topic} existing bank customers ke liye simple process, convenient tenure options aur dedicated customer support ke saath aati hai. Kya aap iske eligibility ya official application process ke baare mein jaanna chahenge?`;
      } else {
        reply = `Ji zaroor! Main aapko ${topic} ke main benefits aur official application steps simple words mein samjhati hoon. Kya aap isme apply karne ke options jaanna chahenge?`;
      }
    } else {
      reply = `Of course! Our ${topic} is designed with flexible options and straightforward onboarding for existing customers. Would you like to know about eligibility or how to check details through our official channels?`;
    }
  }

  // 4. Call Ending Respect Guardrail (caller confirmed "no doubt" / "nahe its ok")
  if (isClosingCue(userMessage)) {
    const stillProbing = /\?\s*$/.test(reply) && !/\b(kya koi aur sawal|any other question)\b/i.test(reply);
    if (stillProbing || hadLoop || reply.length < 15) {
      detectedMistakes.push({
        category: "failed_to_close",
        badReply: rawReply.slice(0, 160),
        lesson:
          "When customer says they have no doubts or wants to finish ('koe doubt nahe hai', 'ok thanks'), politely thank them and close the call warmly without repeating questions.",
      });
      reply = isHindiTurn
        ? "Bahut badhiya ji! Agar aapko aage koi bhi jaankari chahiye ho to aap hamari official website ya nearest branch par check kar sakte hain. Aapke keemti samay ke liye dhanyavaad, aapka din shubh ho!"
        : "Wonderful! Thank you so much for your valuable time today. Whenever you're ready, feel free to check our official website or visit a branch. Have a great day!";
    }
  }

  // 5. Fallback if loop stripped reply down to broken/too-short fragment
  if (reply.length < 16 || /\b(aapke paas){2,}/i.test(reply)) {
    reply = isHindiTurn
      ? `Ji bilkul! Main aapki kaise aur madad kar sakti hoon? Aap ${scenario.title?.replace(/\s+agent$/i, "") || "is scheme"} ke benefits, eligibility ya official process ke baare mein pooch sakte hain.`
      : `Sure! Would you like me to explain the benefits, eligibility, or how to check official details on our website or branch?`;
  }

  return { healedReply: reply, detectedMistakes };
}

export async function recordTurnLearning(params: {
  scenarioId: string;
  userMessage: string;
  assistantReply: string;
  detectedMistakes: Array<Omit<LearningMistakeRecord, "id" | "detectedAt">>;
}): Promise<ScenarioLearningProfile | null> {
  const { scenarioId, userMessage, assistantReply, detectedMistakes } = params;
  if (!scenarioId) return null;

  return updateStore((store) => {
    store.learningProfiles = store.learningProfiles ?? {};
    const profile =
      store.learningProfiles[scenarioId] ?? emptyProfile(scenarioId);

    const now = new Date().toISOString();
    if (detectedMistakes.length > 0) {
      for (const m of detectedMistakes) {
        profile.mistakes.unshift({
          id: `mst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ...m,
          detectedAt: now,
        });
        if (addUniqueLesson(profile, m.lesson)) {
          profile.version += 1;
        }
        profile.mistakesFixedCount += 1;
      }
      profile.mistakes = profile.mistakes.slice(0, 25);
    } else if (userMessage.trim().length >= 3 && assistantReply.trim().length >= 25) {
      // Save clean positive turn as an exemplar when zero mistakes occurred
      const cueNorm = userMessage.trim().toLowerCase();
      const exists = profile.exemplars.some(
        (e) => e.userCue.toLowerCase() === cueNorm
      );
      if (!exists) {
        profile.exemplars.unshift({
          id: `ex-${Date.now()}`,
          userCue: userMessage.trim().slice(0, 120),
          goodReply: assistantReply.trim().slice(0, 240),
          score: 95,
          createdAt: now,
        });
        profile.exemplars = profile.exemplars.slice(0, 10);
      }
    }

    profile.updatedAt = now;
    store.learningProfiles[scenarioId] = profile;
    return profile;
  });
}

export async function applyExplicitUserCorrection(params: {
  scenarioId: string;
  userMessage: string;
  badReply: string;
  betterReply?: string;
  lessonNote?: string;
}): Promise<ScenarioLearningProfile> {
  const { scenarioId, userMessage, badReply, betterReply, lessonNote } = params;
  return updateStore((store) => {
    store.learningProfiles = store.learningProfiles ?? {};
    const profile =
      store.learningProfiles[scenarioId] ?? emptyProfile(scenarioId);

    const now = new Date().toISOString();
    const learnedRule =
      lessonNote?.trim() ||
      (betterReply?.trim()
        ? `When caller says "${userMessage.slice(0, 50)}", respond like: "${betterReply.trim().slice(0, 140)}" instead of repeating "${badReply.slice(0, 60)}".`
        : `Avoid generating "${badReply.slice(0, 80)}" when caller says "${userMessage.slice(0, 50)}".`);

    profile.mistakes.unshift({
      id: `usr-fix-${Date.now()}`,
      category: "user_correction",
      badReply: badReply.slice(0, 180),
      lesson: learnedRule,
      detectedAt: now,
    });
    profile.mistakes = profile.mistakes.slice(0, 25);
    profile.mistakesFixedCount += 1;
    addUniqueLesson(profile, learnedRule);
    profile.version += 1;

    if (betterReply?.trim()) {
      profile.exemplars.unshift({
        id: `ex-fix-${Date.now()}`,
        userCue: userMessage.trim().slice(0, 120),
        goodReply: betterReply.trim().slice(0, 240),
        score: 100,
        createdAt: now,
      });
      profile.exemplars = profile.exemplars.slice(0, 10);
    }

    profile.updatedAt = now;
    store.learningProfiles[scenarioId] = profile;
    return profile;
  });
}

export async function learnFromSession(
  session: SessionRecord,
  scenario: Scenario
): Promise<ScenarioLearningProfile> {
  const transcript = session.transcript ?? [];
  let sessionMistakes = 0;
  const lessonsFromCall: string[] = [];

  for (let i = 0; i < transcript.length; i++) {
    const turn = transcript[i];
    if (turn.speaker !== "assistant" || i === 0) continue;
    const prevUser = [...transcript.slice(0, i)]
      .reverse()
      .find((t) => t.speaker === "user");
    if (!prevUser) continue;

    const { detectedMistakes } = inspectAndHealTurn({
      scenario,
      transcript: transcript.slice(0, i),
      userMessage: prevUser.text,
      rawReply: turn.text,
      isHindiTurn: scenario.spokenLanguage === "hi-IN",
    });
    sessionMistakes += detectedMistakes.length;
    for (const dm of detectedMistakes) {
      lessonsFromCall.push(dm.lesson);
    }
  }

  return updateStore((store) => {
    store.learningProfiles = store.learningProfiles ?? {};
    const profile =
      store.learningProfiles[scenario.id] ?? emptyProfile(scenario.id);

    const now = new Date().toISOString();
    profile.totalCallsAnalyzed += 1;
    let learnedSomethingNew = false;

    for (const lesson of lessonsFromCall) {
      if (addUniqueLesson(profile, lesson)) learnedSomethingNew = true;
    }
    if (sessionMistakes > 0) {
      profile.mistakesFixedCount += sessionMistakes;
    }
    if (learnedSomethingNew || sessionMistakes > 0) {
      profile.version += 1;
    }

    const score = session.overallScore ?? Math.max(45, 92 - sessionMistakes * 14);
    profile.qualityHistory.unshift({
      sessionId: session.id,
      score,
      mistakesFound: sessionMistakes,
      timestamp: now,
    });
    profile.qualityHistory = profile.qualityHistory.slice(0, 20);
    profile.updatedAt = now;
    store.learningProfiles[scenario.id] = profile;
    return profile;
  });
}

export async function getLearningPromptContext(
  scenarioId: string,
  userMessage: string
): Promise<string> {
  const store = await readStore().catch(() => null);
  const profile = store?.learningProfiles?.[scenarioId];
  if (!profile) return "";

  const parts: string[] = [];
  if (profile.learnedLessons.length > 0) {
    parts.push(
      `Self-Learned Rules (v${profile.version}, never repeat past mistakes):\n` +
        profile.learnedLessons
          .slice(0, 4)
          .map((l) => `- ${l}`)
          .join("\n")
    );
  }

  const userLower = userMessage.trim().toLowerCase();
  const matchedEx = profile.exemplars.find(
    (ex) =>
      ex.userCue.toLowerCase() === userLower ||
      userLower.includes(ex.userCue.toLowerCase())
  );
  if (matchedEx) {
    parts.push(
      `Verified Good Response for "${matchedEx.userCue}": "${matchedEx.goodReply}"`
    );
  }

  return parts.join("\n");
}

export async function getLearningProfileSnapshot(
  scenarioId: string
): Promise<ScenarioLearningProfile> {
  const store = await readStore();
  return store.learningProfiles?.[scenarioId] ?? emptyProfile(scenarioId);
}
