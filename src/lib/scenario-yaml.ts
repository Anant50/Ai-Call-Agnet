import type {
  ChannelType,
  ConversationStage,
  RubricCriterion,
  Scenario,
  ScenarioCategory,
} from "./types";

const VALID_CATEGORIES = new Set<ScenarioCategory>([
  "Default",
  "Sales",
  "Hiring",
  "Coaching",
  "Product Manager",
  "Software Engineer",
  "Leadership",
  "MBA",
  "General",
]);

function quoteScalar(value: string): string {
  if (value === "") return '""';
  if (/[:#\-\[\]\{\},&*!|>'"%@`\n\r]/.test(value) || /^\s|\s$/.test(value)) {
    return JSON.stringify(value);
  }
  return value;
}

function formatBlock(key: string, value: string, indent = ""): string {
  const clean = value.replace(/\r\n/g, "\n").trimEnd();
  if (!clean.includes("\n") && clean.length < 100) {
    return `${indent}${key}: ${quoteScalar(clean)}`;
  }
  const body = clean
    .split("\n")
    .map((line) => `${indent}  ${line}`)
    .join("\n");
  return `${indent}${key}: |\n${body}`;
}

export function scenarioToYaml(scenario: Scenario): string {
  const lines: string[] = [
    "# Voxdeskk Scenario Configuration (Form <-> YAML Sync)",
    `title: ${quoteScalar(scenario.title)}`,
    `category: ${quoteScalar(scenario.category)}`,
    `personaName: ${quoteScalar(scenario.personaName)}`,
    `personaRole: ${quoteScalar(scenario.personaRole)}`,
    formatBlock("description", scenario.description),
    formatBlock("instructions", scenario.instructions),
    formatBlock("goal", scenario.goal),
    "",
    "# Voice & AI Engine",
    `aiPipeline: ${quoteScalar(scenario.aiPipeline ?? "galaxy")}`,
    `voice: ${quoteScalar(scenario.voice)}`,
    `spokenLanguage: ${quoteScalar(scenario.spokenLanguage ?? "en-US")}`,
    `transcriptionLanguage: ${quoteScalar(scenario.transcriptionLanguage ?? "auto")}`,
    `noiseCancellation: ${scenario.noiseCancellation !== false}`,
    `userSpeaksFirst: ${Boolean(scenario.userSpeaksFirst)}`,
    `durationMinutes: ${scenario.durationMinutes || 15}`,
    `conductorEnabled: ${scenario.strategy?.conductorEnabled !== false}`,
    `isPublic: ${scenario.isPublic}`,
    "",
    "# Prompt & Script Context",
    formatBlock("openingLine", scenario.openingLine),
    formatBlock("systemPrompt", scenario.systemPrompt),
    formatBlock("knowledgeNotes", scenario.knowledgeNotes ?? ""),
  ];

  lines.push("");
  lines.push("variables:");
  if (scenario.variables.length === 0) {
    lines.push("  []");
  } else {
    for (const v of scenario.variables) {
      lines.push(`  - ${quoteScalar(v)}`);
    }
  }

  lines.push("");
  lines.push("channels:");
  for (const ch of scenario.channels) {
    lines.push(`  - ${quoteScalar(ch)}`);
  }

  lines.push("");
  lines.push("stages:");
  if (!scenario.stages || scenario.stages.length === 0) {
    lines.push("  []");
  } else {
    for (const st of scenario.stages) {
      lines.push(`  - id: ${quoteScalar(st.id)}`);
      lines.push(`    title: ${quoteScalar(st.title)}`);
      lines.push(`    objective: ${quoteScalar(st.objective)}`);
    }
  }

  lines.push("");
  lines.push("rubric:");
  if (scenario.rubric.length === 0) {
    lines.push("  []");
  } else {
    for (const r of scenario.rubric) {
      lines.push(`  - id: ${quoteScalar(r.id)}`);
      lines.push(`    name: ${quoteScalar(r.name)}`);
      lines.push(`    weight: ${Number(r.weight) || 0}`);
      lines.push(`    description: ${quoteScalar(r.description)}`);
    }
  }

  return lines.join("\n");
}

function unquoteScalar(raw: string): string {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s) as string;
      } catch {
        return s.slice(1, -1);
      }
    }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

export function yamlToScenarioPatch(yamlText: string): {
  patch: Partial<Scenario>;
  error?: string;
} {
  const rawLines = yamlText.replace(/\r\n/g, "\n").split("\n");
  const topScalars: Record<string, string> = {};
  const lists: Record<string, Array<string | Record<string, string>>> = {};

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i];
    if (!line.trim() || line.trim().startsWith("#")) {
      i += 1;
      continue;
    }

    const keyMatch = line.match(/^([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
    if (!keyMatch) {
      i += 1;
      continue;
    }

    const key = keyMatch[1];
    const rest = keyMatch[2].trim();

    if (rest === "|" || rest === ">") {
      const blockLines: string[] = [];
      i += 1;
      while (i < rawLines.length) {
        const nextLine = rawLines[i];
        if (nextLine.trim() === "" || /^\s{2,}/.test(nextLine)) {
          blockLines.push(nextLine.replace(/^\s{2}/, ""));
          i += 1;
        } else {
          break;
        }
      }
      topScalars[key] = blockLines.join("\n").trim();
      continue;
    }

    if (rest === "" || rest === "[]") {
      const items: Array<string | Record<string, string>> = [];
      i += 1;
      if (rest !== "[]") {
        let currentObj: Record<string, string> | null = null;
        while (i < rawLines.length) {
          const nextLine = rawLines[i];
          if (!nextLine.trim() || nextLine.trim().startsWith("#")) {
            i += 1;
            continue;
          }
          if (!/^\s+/.test(nextLine)) break;

          const dashObj = nextLine.match(/^\s+-\s+([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
          const dashStr = nextLine.match(/^\s+-\s+(.*)$/);
          const subProp = nextLine.match(/^\s{4,}([a-zA-Z0-9_]+)\s*:\s*(.*)$/);

          if (dashObj) {
            currentObj = { [dashObj[1]]: unquoteScalar(dashObj[2]) };
            items.push(currentObj);
          } else if (subProp && currentObj) {
            currentObj[subProp[1]] = unquoteScalar(subProp[2]);
          } else if (dashStr) {
            currentObj = null;
            items.push(unquoteScalar(dashStr[1]));
          }
          i += 1;
        }
      }
      lists[key] = items;
      continue;
    }

    topScalars[key] = unquoteScalar(rest);
    i += 1;
  }

  const patch: Partial<Scenario> = {};
  if (topScalars.title !== undefined) patch.title = topScalars.title;
  if (topScalars.category && VALID_CATEGORIES.has(topScalars.category as ScenarioCategory)) {
    patch.category = topScalars.category as ScenarioCategory;
  }
  if (topScalars.personaName !== undefined) patch.personaName = topScalars.personaName;
  if (topScalars.personaRole !== undefined) patch.personaRole = topScalars.personaRole;
  if (topScalars.description !== undefined) patch.description = topScalars.description;
  if (topScalars.instructions !== undefined) patch.instructions = topScalars.instructions;
  if (topScalars.goal !== undefined) patch.goal = topScalars.goal;
  if (topScalars.aiPipeline !== undefined) patch.aiPipeline = topScalars.aiPipeline;
  if (topScalars.voice !== undefined) patch.voice = topScalars.voice;
  if (topScalars.spokenLanguage !== undefined) patch.spokenLanguage = topScalars.spokenLanguage;
  if (topScalars.transcriptionLanguage !== undefined) {
    patch.transcriptionLanguage = topScalars.transcriptionLanguage;
  }
  if (topScalars.noiseCancellation !== undefined) {
    patch.noiseCancellation = topScalars.noiseCancellation.toLowerCase() !== "false";
  }
  if (topScalars.userSpeaksFirst !== undefined) {
    patch.userSpeaksFirst = topScalars.userSpeaksFirst.toLowerCase() === "true";
  }
  if (topScalars.durationMinutes !== undefined) {
    const mins = Number(topScalars.durationMinutes);
    if (Number.isFinite(mins) && mins > 0) patch.durationMinutes = mins;
  }
  if (topScalars.isPublic !== undefined) {
    patch.isPublic = topScalars.isPublic.toLowerCase() !== "false";
  }
  if (topScalars.conductorEnabled !== undefined) {
    patch.strategy = {
      ambientSound: "none",
      pushToTalk: false,
      conductorEnabled: topScalars.conductorEnabled.toLowerCase() !== "false",
      maxDurationMin: patch.durationMinutes ?? 15,
      silenceTimeoutSec: 30,
    };
  }
  if (topScalars.openingLine !== undefined) patch.openingLine = topScalars.openingLine;
  if (topScalars.systemPrompt !== undefined) patch.systemPrompt = topScalars.systemPrompt;
  if (topScalars.knowledgeNotes !== undefined) patch.knowledgeNotes = topScalars.knowledgeNotes;

  if (lists.variables) {
    patch.variables = lists.variables.filter((v): v is string => typeof v === "string");
  }
  if (lists.channels) {
    const allowed: ChannelType[] = [
      "Web",
      "Phone number",
      "Online meetings",
      "Website",
      "ChatGPT / Claude",
    ];
    const valid = lists.channels.filter(
      (c): c is ChannelType => typeof c === "string" && allowed.includes(c as ChannelType)
    );
    if (valid.length > 0) patch.channels = valid;
  }
  if (lists.stages) {
    const stages: ConversationStage[] = [];
    lists.stages.forEach((item, idx) => {
      if (typeof item === "object" && item.title) {
        stages.push({
          id: item.id || `st-${idx + 1}`,
          title: item.title,
          objective: item.objective || "",
        });
      }
    });
    patch.stages = stages;
  }
  if (lists.rubric) {
    const rubric: RubricCriterion[] = [];
    lists.rubric.forEach((item, idx) => {
      if (typeof item === "object" && item.name) {
        rubric.push({
          id: item.id || `r-${idx + 1}`,
          name: item.name,
          weight: Number(item.weight) || 25,
          description: item.description || "",
        });
      }
    });
    patch.rubric = rubric;
  }

  return { patch };
}
