"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Cpu,
  Eye,
  FileCode2,
  FileText,
  Info,
  Maximize2,
  MessageSquare,
  Minimize2,
  Phone,
  Play,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Users,
  Volume2,
} from "lucide-react";
import { scenarioToYaml, yamlToScenarioPatch } from "@/lib/scenario-yaml";
import { useApp } from "./AppContext";
import { LanguageCombobox } from "./LanguageCombobox";
import { LiveConversationPlayer } from "./LiveConversationPlayer";
import { MinimalEmbedPreview } from "./MinimalEmbedPreview";
import { ScenarioAgentSidebar } from "./ScenarioAgentSidebar";
import {
  SPOKEN_LANGUAGES,
  TRANSCRIPTION_LANGUAGES,
  resolveSpokenLanguage,
} from "@/lib/languages";
import {
  AI_PIPELINES,
  VOICE_PRESETS,
  resolveVoicePreset,
  speakWithVoicePreset,
} from "@/lib/voices";
import type {
  ChannelType,
  ConversationStage,
  RubricCriterion,
  Scenario,
  ScenarioAgentMessage,
  ScenarioCategory,
  ScenarioLearningProfile,
} from "@/lib/types";

interface AgentStudioProps {
  initialScenario?: Scenario | null;
  isEdit?: boolean;
  initialPrompt?: string;
  initialView?: "editor" | "preview";
}

const CATEGORIES: ScenarioCategory[] = [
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

const QUICK_AI_PROMPTS = [
  {
    label: "## CONTEXT + Anti-Hallucination Policy",
    snippet:
      "\n\n## CONTEXT\nRepresent our campaign clearly and politely. Verified information is strictly limited to what is written in these instructions or knowledge notes. Never invent interest rates, fees, dates, or policy rules outside verified facts.",
  },
  {
    label: "{% if tt_session_type == \"sip_outbound\" %} Outbound Branch",
    snippet:
      "\n\n{% if tt_session_type == \"sip_outbound\" %}\nSpeak as a live outbound phone representative: confirm you reached the right person politely first.\n{% else %}\nGreet the web caller warmly and invite their questions right away.\n{% endif %}",
  },
  {
    label: "## CALL FLOW & LANGUAGE ADAPTATION",
    snippet:
      "\n\n## CALL FLOW\n1. Greet warmly and introduce purpose in 1 short sentence.\n2. Adapt dynamically to Hindi, Hinglish, or English matching the caller.\n3. Answer unexpected questions directly from verified facts and guide interested callers to next steps.",
  },
];

function rubricToMarkdown(rubric: RubricCriterion[]): string {
  if (!rubric || rubric.length === 0) return "";
  const sections = rubric.map(
    (r) => `## ${r.name} (${r.weight}%)\n- ${r.description}`
  );
  return `Evaluate the AI voice assistant on this conversation.\n\n${sections.join("\n\n")}`;
}

function markdownToRubric(text: string): RubricCriterion[] {
  const blocks = text.split(/^##\s+/m).slice(1);
  if (blocks.length === 0) return [];
  return blocks
    .map((block, idx) => {
      const lines = block.split(/\r?\n/);
      const header = lines[0]?.trim() ?? `Criterion ${idx + 1}`;
      const weightMatch = header.match(/\((\d{1,3})\s*%?\)/);
      const weight = weightMatch ? Math.min(100, Math.max(5, Number(weightMatch[1]))) : 25;
      const name = header.replace(/\(\d{1,3}\s*%?\)/, "").trim() || `Criterion ${idx + 1}`;
      const desc = lines
        .slice(1)
        .map((l) => l.replace(/^[-*]\s*/, "").trim())
        .filter(Boolean)
        .join(" ");
      return {
        id: `r-md-${idx + 1}`,
        name,
        weight,
        description: desc || `Evaluates ${name.toLowerCase()}`,
      };
    })
    .filter((r) => r.name.length > 0);
}

const CHANNELS: ChannelType[] = [
  "Web",
  "Phone number",
  "Online meetings",
  "Website",
  "ChatGPT / Claude",
];

const FIELD_INPUT_CLASS =
  "field-input mt-1.5 w-full rounded-lg border px-3 py-2 outline-none transition";

export function AgentStudio({
  initialScenario,
  isEdit = false,
  initialPrompt = "",
  initialView = "editor",
}: AgentStudioProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useApp();

  const [viewMode, setViewMode] = useState<"editor" | "yaml" | "preview">(initialView);
  const [yamlDraft, setYamlDraft] = useState("");
  const [expandUserInstructions, setExpandUserInstructions] = useState(false);
  const [expandAiInstructions, setExpandAiInstructions] = useState(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState(false);
  const [rubrikOpen, setRubrikOpen] = useState(true);
  const [rubrikMode, setRubrikMode] = useState<"edit" | "processed">("edit");
  const [expandRubrik, setExpandRubrik] = useState(false);
  const [modelOpen, setModelOpen] = useState(true);
  const [personaOpen, setPersonaOpen] = useState(false);
  const [channelsOpen, setChannelsOpen] = useState(false);
  const [learningOpen, setLearningOpen] = useState(false);
  const [learningProfile, setLearningProfile] =
    useState<ScenarioLearningProfile | null>(null);
  const [generating, setGenerating] = useState(
    Boolean(initialPrompt && !initialScenario)
  );
  const [saving, setSaving] = useState(false);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
  const [showFullConsole, setShowFullConsole] = useState(false);
  const [quickPhone, setQuickPhone] = useState("+91");
  const [dialingPhone, setDialingPhone] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);
  const [agentThread, setAgentThread] = useState<ScenarioAgentMessage[]>(
    initialScenario?.agentThread ?? []
  );
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const [savedId, setSavedId] = useState<string | null>(
    initialScenario?.id ?? null
  );
  const [savedSlug, setSavedSlug] = useState<string | null>(
    initialScenario?.slug ?? null
  );

  const [title, setTitle] = useState(
    initialScenario
      ? isEdit
        ? initialScenario.title
        : `${initialScenario.title} (Remix)`
      : ""
  );
  const [category, setCategory] = useState<ScenarioCategory>(
    initialScenario?.category ?? "Default"
  );
  const [personaName, setPersonaName] = useState(
    initialScenario?.personaName ?? ""
  );
  const [personaRole, setPersonaRole] = useState(
    initialScenario?.personaRole ?? ""
  );
  const [description, setDescription] = useState(
    initialScenario?.description ?? ""
  );
  const [instructions, setInstructions] = useState(
    initialScenario?.instructions ?? ""
  );
  const [systemPrompt, setSystemPrompt] = useState(
    initialScenario?.systemPrompt ?? ""
  );
  const [openingLine, setOpeningLine] = useState(
    initialScenario?.openingLine ?? ""
  );
  const [goal, setGoal] = useState(
    initialScenario?.goal ?? ""
  );
  const [voice, setVoice] = useState(() =>
    resolveVoicePreset(initialScenario?.voice).id
  );
  const [aiPipeline, setAiPipeline] = useState(
    initialScenario?.aiPipeline ?? "galaxy"
  );
  const [spokenLanguage, setSpokenLanguage] = useState(
    initialScenario?.spokenLanguage ?? "en-US"
  );
  const [transcriptionLanguage, setTranscriptionLanguage] = useState(
    initialScenario?.transcriptionLanguage ?? "auto"
  );
  const [noiseCancellation, setNoiseCancellation] = useState(
    initialScenario?.noiseCancellation ?? true
  );
  const [userSpeaksFirst, setUserSpeaksFirst] = useState(
    initialScenario?.userSpeaksFirst ?? false
  );
  const [durationMinutes, setDurationMinutes] = useState(
    initialScenario?.durationMinutes ?? 15
  );
  const [isPublic, setIsPublic] = useState(initialScenario?.isPublic ?? true);
  const [channels, setChannels] = useState<ChannelType[]>(
    initialScenario?.channels ?? ["Web", "Phone number"]
  );
  const [variablesText, setVariablesText] = useState(
    initialScenario?.variables ? initialScenario.variables.join(", ") : ""
  );
  const [knowledgeNotes, setKnowledgeNotes] = useState(
    initialScenario?.knowledgeNotes ?? ""
  );
  const [stages, setStages] = useState<ConversationStage[]>(
    initialScenario?.stages ?? []
  );
  const [toolsEnabled, setToolsEnabled] = useState<string[]>(
    initialScenario?.toolsEnabled ?? []
  );
  const [conductorEnabled, setConductorEnabled] = useState(
    initialScenario?.strategy?.conductorEnabled ?? true
  );
  const [rubric, setRubric] = useState<RubricCriterion[]>(
    initialScenario?.rubric ?? []
  );
  const [rubricMarkdown, setRubricMarkdown] = useState(() =>
    rubricToMarkdown(initialScenario?.rubric ?? [])
  );

  useEffect(() => {
    const targetId = savedId ?? initialScenario?.id;
    if (!targetId) return;
    let active = true;
    fetch(`/api/learning?scenarioId=${encodeURIComponent(targetId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { profile?: ScenarioLearningProfile } | null) => {
        if (active && d?.profile) setLearningProfile(d.profile);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [savedId, initialScenario?.id, previewRefreshKey]);

  useEffect(() => {
    if (!initialPrompt || initialScenario) return;
    let active = true;
    fetch("/api/agents/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: initialPrompt, save: false }),
    })
      .then((r) => r.json())
      .then((d: { blueprint?: Partial<Scenario> }) => {
        if (!active || !d.blueprint) return;
        const bp = d.blueprint;
        if (bp.title) setTitle(bp.title);
        if (bp.category) setCategory(bp.category);
        if (bp.description) setDescription(bp.description);
        if (bp.instructions) setInstructions(bp.instructions);
        if (bp.personaName) setPersonaName(bp.personaName);
        if (bp.personaRole) setPersonaRole(bp.personaRole);
        if (bp.systemPrompt) setSystemPrompt(bp.systemPrompt);
        if (bp.openingLine) setOpeningLine(bp.openingLine);
        if (bp.goal) setGoal(bp.goal);
        if (bp.channels) setChannels(bp.channels);
        if (bp.rubric) {
          setRubric(bp.rubric);
          setRubricMarkdown(rubricToMarkdown(bp.rubric));
        }
      })
      .finally(() => {
        if (active) setGenerating(false);
      });
    return () => {
      active = false;
    };
  }, [initialPrompt, initialScenario]);

  const switchView = (next: "editor" | "yaml" | "preview") => {
    if (next === "yaml") {
      setYamlDraft(scenarioToYaml(buildDraftScenario()));
    }
    setViewMode(next);
    const url = next === "preview" ? `${pathname}?view=preview` : pathname;
    window.history.replaceState(null, "", url);
  };

  const handleDeleteScenario = async () => {
    const targetId = savedId ?? initialScenario?.id;
    if (!targetId || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Scenario deleted");
        router.push("/workspace");
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewVoice = (voiceId: string) => {
    const preset = resolveVoicePreset(voiceId);
    setPreviewingVoice(voiceId);
    const sampleText =
      spokenLanguage === "hi-IN"
        ? `नमस्ते, मैं ${preset.name} हूँ। आपकी बातचीत शुरू करने के लिए तैयार हूँ।`
        : preset.sampleLine;
    void speakWithVoicePreset(sampleText, voiceId, 1.0, {
      language: spokenLanguage,
      audioElRef,
      onEnd: () => setPreviewingVoice(null),
    });
  };

  const toggleChannel = (ch: ChannelType) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  };

  const inferDraftMetadata = () => {
    const combined = `${systemPrompt}\n${description}\n${instructions}\n${knowledgeNotes}\n${title}`;
    const isHi =
      spokenLanguage === "hi-IN" ||
      /[\u0900-\u097F]/.test(combined) ||
      /\b(namaste|namaskar|aap|aapke|aapko|hum|humare|hamare|apne|apni|baare|bataiye|yojana|hain|hoon|karna|karke|hinglish|hindi)\b/i.test(
        combined
      );
    const extractedName =
      systemPrompt.match(/\b(?:Aap|You are|My name is|Mera naam)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?=\s*(?:hain\b|,|!|\.|ek\b|a\b|an\b))/i)?.[1]?.trim() ||
      systemPrompt.match(/\bintroduction\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i)?.[1]?.trim();
    const extractedRole =
      systemPrompt.match(/\b((?:Senior\s+)?Bank(?:ing)?\s+(?:Relationship\s+)?(?:Executive|Advisor|Assistant|Representative)|Relationship\s+Executive|AI\s+(?:Voice\s+)?Assistant)\b/i)?.[1]?.trim();

    const resolvedName =
      (personaName.trim() && personaName !== "Alex Mercer" ? personaName.trim() : undefined) ||
      extractedName ||
      (isHi ? "Priya Sharma" : "AI Assistant");
    const resolvedRole =
      personaRole.trim() ||
      extractedRole ||
      (isHi ? "Bank Representative" : "Voice Assistant");
    const resolvedLang = isHi && spokenLanguage === "en-US" ? "hi-IN" : spokenLanguage;
    const resolvedTrans = isHi && transcriptionLanguage === "auto" ? "hi-IN" : transcriptionLanguage;
    const cleanOpening =
      openingLine.trim() && !/alex mercer|ready whenever you are/i.test(openingLine)
        ? openingLine.trim()
        : isHi
          ? `Namaste ji! Main ${resolvedName} bol rahi hoon. Main aapko ${title.trim().replace(/\s+agent$/i, "").trim() || "hamari nayi scheme"} ke baare mein jaankari dene ke liye call kar rahi hoon—kya abhi aapke paas do minute hain?`
          : `Hello! This is ${resolvedName}. I'm calling regarding ${title.trim().replace(/\s+agent$/i, "").trim() || "our latest campaign"}—how can I assist you today?`;

    return {
      resolvedName,
      resolvedRole,
      resolvedLang,
      resolvedTrans,
      cleanOpening,
    };
  };

  const buildDraftScenario = (): Scenario => {
    const meta = inferDraftMetadata();
    const initials =
      meta.resolvedName
        .split(/\s+/)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "AI";
    return {
      id: savedId ?? "scn-draft-new",
      slug: savedSlug ?? "draft-preview",
      title,
      category,
      tags: [category],
      description,
      personaName: meta.resolvedName,
      personaRole: meta.resolvedRole,
      avatarBg: initialScenario?.avatarBg ?? "#dbeafe",
      avatarFg: initialScenario?.avatarFg ?? "#1d4ed8",
      avatarInitials: initials,
      overview: description,
      instructions:
        instructions.trim() ||
        (meta.resolvedName || goal
          ? `Interact naturally with ${meta.resolvedName}${meta.resolvedRole ? ` (${meta.resolvedRole})` : ""}. ${goal ? `Goal: ${goal}` : ""}`
          : ""),
      goal,
      whatToExpect: ["Live persona responses calibrated to your prompt"],
      proTips: ["Verify voice preset and rubric criteria before publishing"],
      systemPrompt,
      openingLine: openingLine.trim() || meta.cleanOpening,
      voice,
      aiPipeline,
      spokenLanguage: meta.resolvedLang,
      transcriptionLanguage: meta.resolvedTrans,
      noiseCancellation,
      userSpeaksFirst,
      durationMinutes,
      channels: channels.length ? channels : (["Web"] as ChannelType[]),
      variables: variablesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      knowledgeNotes,
      stages,
      toolsEnabled,
      strategy: {
        ambientSound: "none",
        pushToTalk: false,
        conductorEnabled,
        maxDurationMin: durationMinutes,
        silenceTimeoutSec: 30,
      },
      agentThread,
      rubric,
      isPublic,
      createdBy: "user",
      createdAt: initialScenario?.createdAt ?? new Date().toISOString(),
      remixedFrom: !isEdit && initialScenario ? initialScenario.id : undefined,
    };
  };

  const handleSave = async (navigateAfter = true): Promise<Scenario | null> => {
    if (!title.trim() || !systemPrompt.trim()) {
      showToast("Add a Scenario Title & System Prompt (or generate with AI Agent first)");
      return null;
    }
    setSaving(true);
    try {
      const payload = buildDraftScenario();
      const existingTargetId = savedId ?? (isEdit ? initialScenario?.id : undefined);
      const shouldPatch = Boolean(existingTargetId);
      const url = shouldPatch
        ? `/api/scenarios/${existingTargetId}`
        : "/api/scenarios";
      const method = shouldPatch ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { scenario: Scenario };
        setSavedId(data.scenario.id);
        setSavedSlug(data.scenario.slug);
        if (!personaName.trim() || personaName === "Alex Mercer") {
          setPersonaName(data.scenario.personaName);
        }
        if (!personaRole.trim()) {
          setPersonaRole(data.scenario.personaRole);
        }
        if (!openingLine.trim() || /alex mercer/i.test(openingLine)) {
          setOpeningLine(data.scenario.openingLine);
        }
        if (data.scenario.spokenLanguage) {
          setSpokenLanguage(data.scenario.spokenLanguage);
        }
        if (data.scenario.transcriptionLanguage) {
          setTranscriptionLanguage(data.scenario.transcriptionLanguage);
        }
        setPreviewRefreshKey((k) => k + 1);
        showToast(shouldPatch ? "Scenario updated" : "Scenario saved to Library");
        if (navigateAfter) {
          router.push(`/library/edit/${data.scenario.id}?view=preview`);
        }
        return data.scenario;
      }
    } finally {
      setSaving(false);
    }
    return null;
  };

  const handleVoiceSettingChange = (
    changes: Partial<
      Pick<
        Scenario,
        | "aiPipeline"
        | "voice"
        | "noiseCancellation"
        | "spokenLanguage"
        | "transcriptionLanguage"
        | "userSpeaksFirst"
      >
    >
  ) => {
    if (changes.aiPipeline !== undefined) setAiPipeline(changes.aiPipeline);
    if (changes.voice !== undefined) setVoice(changes.voice);
    if (changes.noiseCancellation !== undefined) {
      setNoiseCancellation(changes.noiseCancellation);
    }
    if (changes.spokenLanguage !== undefined) {
      setSpokenLanguage(changes.spokenLanguage);
    }
    if (changes.transcriptionLanguage !== undefined) {
      setTranscriptionLanguage(changes.transcriptionLanguage);
    }
    if (changes.userSpeaksFirst !== undefined) {
      setUserSpeaksFirst(changes.userSpeaksFirst);
    }
    setPreviewRefreshKey((k) => k + 1);

    const existingTargetId = savedId ?? (isEdit ? initialScenario?.id : undefined);
    if (existingTargetId) {
      void fetch(`/api/scenarios/${existingTargetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      }).then((res) => {
        if (res.ok) {
          showToast("Voice & language updated automatically");
        }
      });
    } else {
      showToast("Voice & language updated in Live Preview");
    }
  };

  const handleSaveVoiceSettings = async () => {
    const existingTargetId = savedId ?? (isEdit ? initialScenario?.id : undefined);
    if (existingTargetId) {
      setSaving(true);
      try {
        const res = await fetch(`/api/scenarios/${existingTargetId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            aiPipeline,
            voice,
            noiseCancellation,
            spokenLanguage,
            transcriptionLanguage,
            userSpeaksFirst,
          }),
        });
        if (res.ok) {
          setPreviewRefreshKey((k) => k + 1);
          showToast("Voice & language settings saved!");
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    if (title.trim() && systemPrompt.trim()) {
      await handleSave(false);
      return;
    }

    setPreviewRefreshKey((k) => k + 1);
    showToast("Applied to Live Preview! Add a Title & Prompt to publish permanently.");
  };

  const handleOpenPreview = async () => {
    if (!savedId) {
      if (title.trim() && systemPrompt.trim()) {
        const created = await handleSave(false);
        if (created) {
          router.push(`/library/edit/${created.id}?view=preview`);
          return;
        }
      }
    } else if (isEdit) {
      await handleSave(false);
    }
    switchView("preview");
  };

  const handleApplyAgentPatch = (
    patch: Partial<Scenario>,
    savedScenario?: Scenario | null
  ) => {
    if (patch.title) setTitle(patch.title);
    if (patch.category) setCategory(patch.category);
    if (patch.personaName) setPersonaName(patch.personaName);
    if (patch.personaRole) setPersonaRole(patch.personaRole);
    if (patch.description) setDescription(patch.description);
    if (patch.instructions !== undefined) setInstructions(patch.instructions);
    if (patch.goal) setGoal(patch.goal);
    if (patch.systemPrompt) setSystemPrompt(patch.systemPrompt);
    if (patch.openingLine) setOpeningLine(patch.openingLine);
    if (patch.knowledgeNotes !== undefined) setKnowledgeNotes(patch.knowledgeNotes);
    if (patch.spokenLanguage) setSpokenLanguage(patch.spokenLanguage);
    if (patch.transcriptionLanguage) {
      setTranscriptionLanguage(patch.transcriptionLanguage);
    }
    if (patch.variables) setVariablesText(patch.variables.join(", "));
    if (patch.stages?.length) setStages(patch.stages);
    if (patch.rubric?.length) {
      setRubric(patch.rubric);
      setRubricMarkdown(rubricToMarkdown(patch.rubric));
    }
    if (patch.channels?.length) setChannels(patch.channels);
    if (patch.aiPipeline) setAiPipeline(patch.aiPipeline);
    if (patch.voice) setVoice(resolveVoicePreset(patch.voice).id);
    if (patch.noiseCancellation !== undefined) {
      setNoiseCancellation(patch.noiseCancellation);
    }
    if (patch.userSpeaksFirst !== undefined) {
      setUserSpeaksFirst(patch.userSpeaksFirst);
    }
    if (patch.durationMinutes !== undefined) {
      setDurationMinutes(patch.durationMinutes);
    }
    if (patch.strategy?.conductorEnabled !== undefined) {
      setConductorEnabled(patch.strategy.conductorEnabled);
    }
    if (patch.isPublic !== undefined) {
      setIsPublic(patch.isPublic);
    }
    if (savedScenario?.id) {
      setSavedId(savedScenario.id);
      setSavedSlug(savedScenario.slug);
    }
    setPreviewRefreshKey((k) => k + 1);
    showToast("All studio fields auto-filled from script!");
  };

  const handleDialRealPhone = async () => {
    const number = quickPhone.trim();
    if (!number || dialingPhone) return;
    setDialingPhone(true);
    try {
      const targetId = savedId ?? draftScenario.id;
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "phone_call",
          scenarioId: targetId,
          toNumber: number,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { call?: { status?: string } };
        showToast(
          `Call initiated to ${number} (${data.call?.status ?? "ringing"})`
        );
      } else {
        showToast("Could not place call — check phone number format");
      }
    } finally {
      setDialingPhone(false);
    }
  };

  const totalWeight = rubric.reduce((sum, r) => sum + Number(r.weight || 0), 0);
  const currentVoicePreset = resolveVoicePreset(voice);
  const draftScenario = buildDraftScenario();

  return (
    <div className="dot-grid-bg min-h-full px-4 py-6 pb-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Top Bar with Editor / Preview Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
              Scenario Studio{" "}
              <span className="font-normal text-zinc-500">
                · {title.trim() || "New Blank Agent"}
              </span>
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              Write or paste your scheme script on the left and test live in Preview on the right.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Form / YAML / Preview Switcher matching ToughTongue */}
            <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#141517]">
              <button
                type="button"
                onClick={() => switchView("editor")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs transition ${
                  viewMode === "editor"
                    ? "bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-300"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" /> Form
              </button>
              <button
                type="button"
                onClick={() => switchView("yaml")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs transition ${
                  viewMode === "yaml"
                    ? "bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-300"
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" /> YAML
              </button>
              <button
                type="button"
                onClick={() => void handleOpenPreview()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs transition ${
                  viewMode === "preview"
                    ? "bg-cyan-600 font-semibold text-white"
                    : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-300"
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> Preview
              </button>
            </div>

            {savedSlug && (
              <button
                type="button"
                onClick={() => router.push(`/channels?scenario=${savedId}`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <Phone className="h-3.5 w-3.5 text-[#0070f3]" /> Outbound Call
              </button>
            )}

            {isEdit && initialScenario && initialScenario.createdBy !== "voxdeskk-team" && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDeleteScenario()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005cc5] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Publish Scenario"}
            </button>
          </div>
        </div>

        {/* Persistent Split-Screen: Left AI Scenario Agent Chat + Right Form or Live Preview */}
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Panel (Red Circle in ToughTongue): Script Generator & Scheme Paste Agent */}
          <div className="lg:sticky lg:top-4 lg:col-span-5 lg:h-[calc(100vh-170px)]">
            <ScenarioAgentSidebar
              scenarioId={savedId}
              draftScenario={draftScenario}
              messages={agentThread}
              onMessagesChange={setAgentThread}
              onApplyPatch={handleApplyAgentPatch}
              savingState={saving ? "saving" : "saved"}
            />
          </div>

          {/* Right Panel: Live Preview (?view=preview) OR 5-Tab Form (Form) */}
          <div className="space-y-5 lg:col-span-7">
            {viewMode === "preview" ? (
              <div className="space-y-5">
                <div>
                  <div className="flex items-center gap-2 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    <Eye className="h-5 w-5 text-sky-500" />
                    <span>Live Preview</span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    Preview updates automatically when saved.
                  </p>
                </div>

                <div className="overflow-hidden rounded-xl border border-zinc-200 bg-[#090b0f] shadow-lg dark:border-zinc-800">
                  <div className="flex items-center justify-between border-b border-zinc-800/90 bg-[#0f1116] px-3.5 py-2">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                      </div>
                      <span className="font-mono text-xs text-zinc-300">Minimal Embed</span>
                    </div>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {resolveSpokenLanguage(spokenLanguage).label} · {currentVoicePreset.name}
                    </span>
                  </div>

                  {savedId ? (
                    <iframe
                      key={`minimal-iframe-${savedId}-${previewRefreshKey}`}
                      src={`/embed/minimal/${savedId}?pulse=true&hidePoweredBy=true&transcribe=true`}
                      allow="microphone"
                      title="Scenario Preview"
                      className="h-[340px] w-full border-0 bg-[#07090c]"
                    />
                  ) : (
                    <MinimalEmbedPreview
                      scenario={draftScenario}
                      showHeader={false}
                      showChrome={false}
                      heightClass="min-h-[290px]"
                    />
                  )}
                </div>

                {/* Hear it on a real phone */}
                <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#111317]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                        <Phone className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          Hear it on a real phone
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          We ring your number in seconds using this scenario &amp; script.
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                      Unlimited calls
                    </span>
                  </div>

                  <div className="mt-3">
                    <label className="field-label">Your phone</label>
                    <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="tel"
                        value={quickPhone}
                        onChange={(e) => setQuickPhone(e.target.value)}
                        placeholder="+91..."
                        className="field-input flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
                      />
                      <button
                        type="button"
                        disabled={dialingPhone || !quickPhone.trim()}
                        onClick={() => void handleDialRealPhone()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#005cc5] disabled:opacity-50"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {dialingPhone ? "Dialing..." : "Call me again"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Share | Try Now | Details */}
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const sharePath = savedId
                        ? `${window.location.origin}/embed/minimal/${savedId}?pulse=true&hidePoweredBy=true&transcribe=true`
                        : window.location.href;
                      void navigator.clipboard?.writeText(sharePath);
                      showToast("Preview embed link copied to clipboard");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <Copy className="h-3.5 w-3.5" /> Share
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        savedSlug ? `/library/${savedSlug}` : "/library"
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0070f3] py-2.5 text-xs font-semibold text-white transition hover:bg-[#005cc5]"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" /> Try Now
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        savedSlug ? `/library/${savedSlug}` : "/library"
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-fuchsia-600 py-2.5 text-xs font-semibold text-white transition hover:bg-fuchsia-700"
                  >
                    <Info className="h-3.5 w-3.5" /> Details
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
                  <span>Try, share, or view details of your scenario</span>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setShowFullConsole((p) => !p)}
                      className="inline-flex items-center gap-1.5 font-medium text-[#0070f3] hover:underline"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {showFullConsole ? "Hide Full Transcript Console" : "Open Full Transcript Console"}
                    </button>
                    <button
                      type="button"
                      onClick={() => switchView("editor")}
                      className="font-semibold text-zinc-700 underline hover:text-zinc-950 dark:text-zinc-300"
                    >
                      Edit in Form
                    </button>
                  </div>
                </div>

                {showFullConsole && (
                  <LiveConversationPlayer
                    key={`preview-${draftScenario.id}-${voice}-${userSpeaksFirst}-${previewRefreshKey}`}
                    scenario={draftScenario}
                    channel="Web"
                    embedded
                  />
                )}
              </div>
            ) : viewMode === "yaml" ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#111317]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-zinc-50">
                      <FileCode2 className="h-4 w-4 text-sky-500" />
                      Declarative Scenario YAML
                    </h2>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      Edit scenario persona, voice, script rules, stages, and rubric in YAML and sync directly to Form &amp; Live Preview.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(yamlDraft);
                        showToast("YAML copied to clipboard");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy YAML
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const { patch, error } = yamlToScenarioPatch(yamlDraft);
                        if (error) {
                          showToast(error);
                          return;
                        }
                        handleApplyAgentPatch(patch);
                        showToast("YAML synced to Studio Form & Live Preview!");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#005cc5]"
                    >
                      <Check className="h-3.5 w-3.5" /> Apply YAML to Studio
                    </button>
                  </div>
                </div>
                <textarea
                  rows={24}
                  value={yamlDraft}
                  onChange={(e) => setYamlDraft(e.target.value)}
                  spellCheck={false}
                  className="field-input mt-4 w-full rounded-xl border p-4 font-mono text-xs leading-relaxed outline-none"
                />
              </div>
            ) : (
              <>
                {generating && (
                  <div className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs font-medium text-sky-600 dark:text-sky-400">
                    <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                    Auto-drafting Studio fields from your prompt...
                  </div>
                )}

                <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 text-xs shadow-xs dark:border-zinc-800 dark:bg-[#0c0e12]">
                  {/* T Name */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <Type className="h-3.5 w-3.5 text-sky-400" />
                      <span>Name</span>
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. New Scheme Campaign Agent"
                      className={FIELD_INPUT_CLASS}
                    />
                  </div>

                  {/* Type */}
                  <div>
                    <label
                      title="Controls agent scenario preset classification"
                      className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <Sliders className="h-3.5 w-3.5 text-sky-400" />
                      <span>Type</span>
                      <Info className="h-3 w-3 text-zinc-400" />
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ScenarioCategory)}
                      className={FIELD_INPUT_CLASS}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Public Description */}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <FileText className="h-3.5 w-3.5 text-sky-400" />
                      <span>Public Description</span>
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what this voice AI assistant does for users..."
                      className={`${FIELD_INPUT_CLASS} leading-relaxed`}
                    />
                  </div>

                  {/* User Instructions */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        <FileText className="h-3.5 w-3.5 text-sky-400" />
                        <span>User Instructions</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setExpandUserInstructions((p) => !p)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-500 hover:underline"
                      >
                        {expandUserInstructions ? (
                          <>
                            <Minimize2 className="h-3 w-3" /> Collapse
                          </>
                        ) : (
                          <>
                            <Maximize2 className="h-3 w-3" /> Expand
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      rows={expandUserInstructions ? 10 : 4}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Instructions shown to callers/users (e.g. role, what to ask, privacy boundaries)..."
                      className={`${FIELD_INPUT_CLASS} font-mono leading-relaxed`}
                    />
                  </div>

                  {/* AI Instructions */}
                  <div className="relative">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        title="Core system prompt, script context, and runtime rules used by the AI"
                        className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                        <span>AI Instructions</span>
                        <Info className="h-3 w-3 text-zinc-400" />
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setShowQuickPrompts((p) => !p)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-500 hover:underline"
                        >
                          <Sparkles className="h-3 w-3" /> Quick Prompts
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandAiInstructions((p) => !p)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-500 hover:underline"
                        >
                          {expandAiInstructions ? (
                            <>
                              <Minimize2 className="h-3 w-3" /> Collapse
                            </>
                          ) : (
                            <>
                              <Maximize2 className="h-3 w-3" /> Expand
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {showQuickPrompts && (
                      <div className="mt-2 space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-700 dark:bg-[#14171d]">
                        {QUICK_AI_PROMPTS.map((qp) => (
                          <button
                            key={qp.label}
                            type="button"
                            onClick={() => {
                              setSystemPrompt((prev) => `${prev}${qp.snippet}`.trimStart());
                              setShowQuickPrompts(false);
                              showToast(`Inserted ${qp.label}`);
                            }}
                            className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-zinc-700 hover:bg-white dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            + {qp.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={expandAiInstructions ? 16 : 7}
                      value={systemPrompt}
                      onChange={(e) => setSystemPrompt(e.target.value)}
                      placeholder="## CONTEXT&#10;Write AI system instructions, persona, verified campaign facts, and call flow rules..."
                      className={`${FIELD_INPUT_CLASS} font-mono leading-relaxed`}
                    />
                  </div>

                  {/* Accordion 1: Rubrik (Optional) */}
                  <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setRubrikOpen((p) => !p)}
                      className="flex w-full items-center justify-between py-1.5 text-left text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="flex items-center gap-2">
                        {rubrikOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <span>
                          Rubrik <span className="font-normal text-zinc-400">(Optional)</span>
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {rubric.length} criteria · {totalWeight}%
                      </span>
                    </button>

                    {rubrikOpen && (
                      <div className="mt-2.5 space-y-3">
                        <div className="flex items-center justify-between border-b border-zinc-200 pb-2 dark:border-zinc-800">
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() => setRubrikMode("edit")}
                              className={`border-b-2 pb-1 text-[11px] font-semibold transition ${
                                rubrikMode === "edit"
                                  ? "border-sky-500 text-sky-500"
                                  : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                              }`}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setRubrikMode("processed")}
                              className={`border-b-2 pb-1 text-[11px] font-semibold transition ${
                                rubrikMode === "processed"
                                  ? "border-sky-500 text-sky-500"
                                  : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                              }`}
                            >
                              Processed ({rubric.length})
                            </button>
                          </div>
                          {rubrikMode === "edit" && (
                            <button
                              type="button"
                              onClick={() => setExpandRubrik((p) => !p)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-500 hover:underline"
                            >
                              {expandRubrik ? (
                                <>
                                  <Minimize2 className="h-3 w-3" /> Collapse
                                </>
                              ) : (
                                <>
                                  <Maximize2 className="h-3 w-3" /> Expand
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {rubrikMode === "edit" ? (
                          <textarea
                            rows={expandRubrik ? 12 : 6}
                            value={rubricMarkdown}
                            onChange={(e) => {
                              const nextMd = e.target.value;
                              setRubricMarkdown(nextMd);
                              const parsed = markdownToRubric(nextMd);
                              if (parsed.length > 0) setRubric(parsed);
                            }}
                            placeholder="Evaluate the AI voice assistant on this call.&#10;&#10;## Language and tone (25%)&#10;- Polite, natural conversational tone"
                            className="field-input w-full rounded-lg border p-3 font-mono text-xs leading-relaxed outline-none"
                          />
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-zinc-500">
                                Total rubric weight:{" "}
                                <strong className={totalWeight === 100 ? "text-emerald-500" : "text-amber-500"}>
                                  {totalWeight}%
                                </strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [
                                    ...rubric,
                                    {
                                      id: `r-${Date.now()}`,
                                      name: "New Criterion",
                                      description: "Describe evaluation expectation",
                                      weight: 25,
                                    },
                                  ];
                                  setRubric(next);
                                  setRubricMarkdown(rubricToMarkdown(next));
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium dark:border-zinc-700"
                              >
                                <Plus className="h-3 w-3" /> Add Criterion
                              </button>
                            </div>
                            {rubric.map((item, idx) => (
                              <div
                                key={item.id}
                                className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 dark:border-zinc-800 dark:bg-[#13161b]"
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={item.name}
                                    onChange={(e) => {
                                      const next = rubric.map((r, i) =>
                                        i === idx ? { ...r, name: e.target.value } : r
                                      );
                                      setRubric(next);
                                      setRubricMarkdown(rubricToMarkdown(next));
                                    }}
                                    className="field-input flex-1 rounded-lg border px-2.5 py-1.5 font-semibold outline-none"
                                  />
                                  <input
                                    type="number"
                                    min={5}
                                    max={100}
                                    value={item.weight}
                                    onChange={(e) => {
                                      const next = rubric.map((r, i) =>
                                        i === idx ? { ...r, weight: Number(e.target.value) } : r
                                      );
                                      setRubric(next);
                                      setRubricMarkdown(rubricToMarkdown(next));
                                    }}
                                    className="field-input w-20 rounded-lg border px-2 py-1.5 text-center outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = rubric.filter((_, i) => i !== idx);
                                      setRubric(next);
                                      setRubricMarkdown(rubricToMarkdown(next));
                                    }}
                                    className="rounded p-1.5 text-zinc-400 hover:text-red-500"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) => {
                                    const next = rubric.map((r, i) =>
                                      i === idx ? { ...r, description: e.target.value } : r
                                    );
                                    setRubric(next);
                                    setRubricMarkdown(rubricToMarkdown(next));
                                  }}
                                  className="field-input mt-2 w-full rounded-lg border px-2.5 py-1.5 outline-none"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Accordion 2: Self-Learning AI Memory */}
                  <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setLearningOpen((p) => !p)}
                      className="flex w-full items-center justify-between py-1.5 text-left text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="flex items-center gap-2">
                        {learningOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-violet-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                        <span>Self-Learning Memory</span>
                      </span>
                      <span className="font-mono text-[10px] text-violet-500">
                        v{learningProfile?.version ?? 1} · {learningProfile?.mistakesFixedCount ?? 0} fixes learned
                      </span>
                    </button>

                    {learningOpen && (
                      <div className="mt-2.5 space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-[#13161b]">
                        <div className="flex flex-wrap gap-3 text-[11px] text-zinc-600 dark:text-zinc-400">
                          <span>
                            Model Version: <strong className="text-violet-500">v{learningProfile?.version ?? 1}</strong>
                          </span>
                          <span>
                            Calls Analyzed: <strong>{learningProfile?.totalCallsAnalyzed ?? 0}</strong>
                          </span>
                          <span>
                            Mistakes Fixed: <strong>{learningProfile?.mistakesFixedCount ?? 0}</strong>
                          </span>
                        </div>

                        {learningProfile?.learnedLessons && learningProfile.learnedLessons.length > 0 ? (
                          <ul className="space-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                            {learningProfile.learnedLessons.slice(0, 5).map((lesson, lIdx) => (
                              <li key={lIdx} className="flex items-start gap-1.5">
                                <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                                <span>{lesson}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11px] text-zinc-500">
                            Run live conversations or click &quot;Teach Fix&quot; in Live Preview — every mistake caught and correction taught automatically trains future calls.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Accordion 3: AI Model & Voice */}
                  <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setModelOpen((p) => !p)}
                      className="flex w-full items-center justify-between py-1.5 text-left text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="flex items-center gap-2">
                        {modelOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <Cpu className="h-3.5 w-3.5 text-sky-400" />
                        <span>AI Model &amp; Voice</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {resolveSpokenLanguage(spokenLanguage).label} · {currentVoicePreset.name}
                      </span>
                    </button>

                    {modelOpen && (
                      <div className="mt-3 space-y-4">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {AI_PIPELINES.map((pipe) => (
                            <button
                              key={pipe.id}
                              type="button"
                              onClick={() => handleVoiceSettingChange({ aiPipeline: pipe.id })}
                              className={`rounded-xl border p-3 text-left transition ${
                                aiPipeline === pipe.id
                                  ? "border-[#0070f3] bg-blue-50/70 dark:bg-blue-950/35"
                                  : "border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#13161b]"
                              }`}
                            >
                              <div className="font-bold text-zinc-900 dark:text-zinc-100">
                                {pipe.label}
                              </div>
                              <div className="mt-0.5 text-[11px] text-zinc-500">
                                {pipe.model}
                              </div>
                            </button>
                          ))}
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <label className="field-label">
                              Voice ({VOICE_PRESETS.length} distinct presets)
                            </label>
                            <span className="text-[11px] text-zinc-500">
                              Click ▶ to audition
                            </span>
                          </div>
                          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {VOICE_PRESETS.map((preset) => {
                              const selected = voice === preset.id;
                              const playing = previewingVoice === preset.id;
                              return (
                                <div
                                  key={preset.id}
                                  onClick={() => handleVoiceSettingChange({ voice: preset.id })}
                                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 transition ${
                                    selected
                                      ? "border-[#0070f3] bg-blue-50/60 ring-1 ring-[#0070f3]/30 dark:bg-blue-950/35"
                                      : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#13161b]"
                                  }`}
                                >
                                  <div className="min-w-0 pr-2">
                                    <div className="font-bold text-zinc-900 dark:text-zinc-100">
                                      {preset.label}
                                    </div>
                                    <div className="mt-0.5 truncate text-[10.5px] text-zinc-500">
                                      {preset.description}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleVoiceSettingChange({ voice: preset.id });
                                      handlePreviewVoice(preset.id);
                                    }}
                                    aria-label={`Preview ${preset.name}`}
                                    className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-medium transition ${
                                      playing
                                        ? "border-[#0070f3] bg-[#0070f3] text-white"
                                        : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                    }`}
                                  >
                                    <Volume2 className="h-3 w-3" />
                                    {playing ? "Playing" : "Preview"}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <label className="flex items-center justify-between rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
                          <div>
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              Noise Cancellation (Better for noisy environments)
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              Focuses Whisper STT on foreground speaker voice
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={noiseCancellation}
                            onChange={(e) =>
                              handleVoiceSettingChange({ noiseCancellation: e.target.checked })
                            }
                            className="h-4 w-4 accent-[#0070f3]"
                          />
                        </label>

                        <div className="rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <LanguageCombobox
                              label="Spoken language"
                              value={spokenLanguage}
                              options={SPOKEN_LANGUAGES}
                              onChange={(nextLang) =>
                                handleVoiceSettingChange({ spokenLanguage: nextLang })
                              }
                              searchPlaceholder="Search select language..."
                            />
                            <LanguageCombobox
                              label="Transcription language"
                              value={transcriptionLanguage}
                              options={TRANSCRIPTION_LANGUAGES}
                              onChange={(nextTrans) =>
                                handleVoiceSettingChange({ transcriptionLanguage: nextTrans })
                              }
                              searchPlaceholder="Search transcription language..."
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-[#0d0f13]">
                          <label className="flex items-center gap-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                            <input
                              type="checkbox"
                              checked={userSpeaksFirst}
                              onChange={(e) =>
                                handleVoiceSettingChange({ userSpeaksFirst: e.target.checked })
                              }
                              className="h-3.5 w-3.5 accent-[#0070f3]"
                            />
                            User speaks first
                          </label>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSaveVoiceSettings()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#005cc5] disabled:opacity-50"
                          >
                            <Save className="h-3 w-3" />
                            {saving ? "Saving..." : "Save Voice & Language"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 3: Persona, Opening Line & Knowledge */}
                  <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setPersonaOpen((p) => !p)}
                      className="flex w-full items-center justify-between py-1.5 text-left text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="flex items-center gap-2">
                        {personaOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <Users className="h-3.5 w-3.5 text-sky-400" />
                        <span>Persona, Opening Line &amp; Knowledge</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {personaName || "Unset"} · {stages.length} stages
                      </span>
                    </button>

                    {personaOpen && (
                      <div className="mt-3 space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="field-label">AI Persona Name</label>
                            <input
                              type="text"
                              value={personaName}
                              onChange={(e) => setPersonaName(e.target.value)}
                              placeholder="e.g. Neha"
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                          <div>
                            <label className="field-label">Persona Role / Title</label>
                            <input
                              type="text"
                              value={personaRole}
                              onChange={(e) => setPersonaRole(e.target.value)}
                              placeholder="e.g. Campaign Voice Executive"
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="field-label">Opening Line (First Spoken Turn)</label>
                          <textarea
                            rows={2}
                            value={openingLine}
                            onChange={(e) => setOpeningLine(e.target.value)}
                            placeholder="First line spoken automatically when call starts..."
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="field-label">User Session Goal</label>
                          <input
                            type="text"
                            value={goal}
                            onChange={(e) => setGoal(e.target.value)}
                            placeholder="Target outcome for this conversation..."
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="field-label">Knowledge Base / Playbook Context</label>
                          <textarea
                            rows={4}
                            value={knowledgeNotes}
                            onChange={(e) => setKnowledgeNotes(e.target.value)}
                            placeholder="Paste full scheme facts, interest terms, FAQs, or call script..."
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <label className="field-label">Conversation Stages ({stages.length})</label>
                            <button
                              type="button"
                              onClick={() =>
                                setStages((prev) => [
                                  ...prev,
                                  {
                                    id: `st-${Date.now()}`,
                                    title: `Stage ${prev.length + 1}`,
                                    objective: "Describe stage objective",
                                  },
                                ])
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium dark:border-zinc-700"
                            >
                              <Plus className="h-3 w-3" /> Add Stage
                            </button>
                          </div>
                          <div className="mt-2 space-y-2">
                            {stages.map((st, idx) => (
                              <div
                                key={st.id}
                                className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50/50 p-2.5 dark:border-zinc-800 dark:bg-[#13161b] sm:flex-row sm:items-center"
                              >
                                <input
                                  type="text"
                                  value={st.title}
                                  onChange={(e) =>
                                    setStages((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, title: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="field-input w-full rounded-lg border px-2.5 py-1.5 font-semibold outline-none sm:w-44"
                                />
                                <input
                                  type="text"
                                  value={st.objective}
                                  onChange={(e) =>
                                    setStages((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, objective: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="field-input flex-1 rounded-lg border px-2.5 py-1.5 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStages((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="rounded p-1.5 text-zinc-400 hover:text-red-500"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="field-label">Agent Tools &amp; Live Conductor</label>
                          <div className="flex flex-wrap gap-2">
                            {["show_slide", "whiteboard_note", "book_meeting", "crm_lookup"].map(
                              (tool) => {
                                const on = toolsEnabled.includes(tool);
                                return (
                                  <button
                                    key={tool}
                                    type="button"
                                    onClick={() =>
                                      setToolsEnabled((prev) =>
                                        prev.includes(tool)
                                          ? prev.filter((t) => t !== tool)
                                          : [...prev, tool]
                                      )
                                    }
                                    className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                                      on
                                        ? "border-[#0070f3] bg-blue-50 text-[#0070f3] dark:bg-blue-950/40"
                                        : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                                    }`}
                                  >
                                    {tool}
                                  </button>
                                );
                              }
                            )}
                          </div>
                          <label className="flex items-center gap-2.5 pt-1 text-zinc-600 dark:text-zinc-300">
                            <input
                              type="checkbox"
                              checked={conductorEnabled}
                              onChange={(e) => setConductorEnabled(e.target.checked)}
                              className="h-4 w-4 accent-[#0070f3]"
                            />
                            Enable Live Conductor pacing during sessions
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 4: Deployment, Channels & Variables */}
                  <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setChannelsOpen((p) => !p)}
                      className="flex w-full items-center justify-between py-1.5 text-left text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="flex items-center gap-2">
                        {channelsOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <span>Deployment, Channels &amp; Variables</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {channels.length} channels
                      </span>
                    </button>

                    {channelsOpen && (
                      <div className="mt-3 space-y-4">
                        <div>
                          <label className="field-label">
                            Session Time Limit (0 = Unlimited / No limit)
                          </label>
                          <div className="mt-1.5 flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={480}
                              value={durationMinutes}
                              onChange={(e) => setDurationMinutes(Math.max(0, Number(e.target.value)))}
                              className="field-input w-36 rounded-lg border px-3 py-2 outline-none transition"
                            />
                            <button
                              type="button"
                              onClick={() => setDurationMinutes(0)}
                              className={`rounded-lg border px-3 py-2 text-[11px] font-medium transition ${
                                durationMinutes === 0
                                  ? "border-[#0070f3] bg-blue-50 text-[#0070f3]"
                                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                              }`}
                            >
                              No Limit
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="field-label">Enabled Deployment Channels</label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {CHANNELS.map((ch) => {
                              const activeCh = channels.includes(ch);
                              return (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => toggleChannel(ch)}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium transition ${
                                    activeCh
                                      ? "border-[#0070f3] bg-blue-50 text-[#0070f3] dark:bg-blue-950/40"
                                      : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                                  }`}
                                >
                                  {activeCh && <Check className="h-3 w-3" />}
                                  {ch}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label className="field-label">
                            Dynamic Prompt Variables (comma-separated)
                          </label>
                          <input
                            type="text"
                            value={variablesText}
                            onChange={(e) => setVariablesText(e.target.value)}
                            placeholder="Bank Name, user_name, deal_size"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <label className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-300">
                          <input
                            type="checkbox"
                            checked={isPublic}
                            onChange={(e) => setIsPublic(e.target.checked)}
                            className="h-4 w-4 accent-[#0070f3]"
                          />
                          <span className="font-medium">
                            Publish to public Voxdeskk Library
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
