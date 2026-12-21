export type ScenarioCategory =
  | "Default"
  | "Sales"
  | "Hiring"
  | "Coaching"
  | "Product Manager"
  | "Software Engineer"
  | "Leadership"
  | "MBA"
  | "General";

export type ChannelType =
  | "Web"
  | "Phone number"
  | "Online meetings"
  | "Website"
  | "ChatGPT / Claude";

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  weight: number;
}

export interface ConversationStage {
  id: string;
  title: string;
  objective: string;
}

export interface ScenarioStrategy {
  ambientSound: "none" | "office" | "cafe" | "call-center";
  pushToTalk: boolean;
  conductorEnabled: boolean;
  maxDurationMin: number;
  silenceTimeoutSec: number;
}

export interface ScenarioAgentMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  appliedPatch?: boolean;
}

export interface Scenario {
  id: string;
  slug: string;
  title: string;
  category: ScenarioCategory;
  tags: string[];
  description: string;
  personaName: string;
  personaRole: string;
  avatarBg: string;
  avatarFg: string;
  avatarInitials: string;
  overview: string;
  instructions: string;
  goal: string;
  whatToExpect: string[];
  proTips: string[];
  systemPrompt: string;
  openingLine: string;
  voice: string;
  aiPipeline?: string;
  spokenLanguage?: string;
  transcriptionLanguage?: string;
  noiseCancellation?: boolean;
  userSpeaksFirst?: boolean;
  durationMinutes: number;
  channels: ChannelType[];
  variables: string[];
  knowledgeNotes?: string;
  stages?: ConversationStage[];
  toolsEnabled?: string[];
  strategy?: ScenarioStrategy;
  agentThread?: ScenarioAgentMessage[];
  rubric: RubricCriterion[];
  isPublic: boolean;
  isCoach?: boolean;
  featured?: boolean;
  createdBy: string;
  createdAt: string;
  remixedFrom?: string;
}

export interface CollectionModule {
  id: string;
  title: string;
  scenarioIds: string[];
}

export interface Collection {
  id: string;
  slug: string;
  title: string;
  description: string;
  isPublic: boolean;
  accentColor: string;
  coverType: "pm" | "mba" | "sales" | "mbb";
  modules: CollectionModule[];
}

export interface CopilotAssistant {
  id: string;
  title: string;
  category: string;
  description: string;
  systemPrompt: string;
  triggerRules: string[];
  quickActions: string[];
  avatarBg: string;
  avatarFg: string;
  avatarInitials: string;
  isFeatured: boolean;
  createdBy: string;
}

export interface TranscriptTurn {
  id: string;
  speaker: "user" | "assistant";
  text: string;
  timestamp: string;
}

export interface SlideArtifact {
  id: string;
  title: string;
  bullets: string[];
  kind: "slide" | "whiteboard" | "tool";
  createdAt: string;
}

export interface RubricScore {
  criterionId: string;
  criterionName: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface SessionRecord {
  id: string;
  scenarioId: string;
  scenarioSlug: string;
  scenarioTitle: string;
  personaName: string;
  status: "active" | "completed";
  channel: ChannelType;
  startedAt: string;
  endedAt?: string;
  durationSec: number;
  variables?: Record<string, string>;
  scenarioSnapshot?: Scenario;
  artifacts?: SlideArtifact[];
  conductorHints?: string[];
  transcript: TranscriptTurn[];
  rubricScores: RubricScore[];
  overallScore?: number;
  summary?: string;
  strengths?: string[];
  improvements?: string[];
  userEmail: string;
}

export interface PhoneCallRecord {
  id: string;
  toNumber: string;
  fromNumber: string;
  scenarioId: string;
  scenarioTitle: string;
  status: "queued" | "ringing" | "in-progress" | "completed" | "failed";
  provider?: "twilio" | "sip-browser";
  externalSid?: string;
  sessionId?: string;
  durationSec: number;
  createdAt: string;
  summary: string;
}

export interface BatchCallContact {
  id: string;
  name: string;
  phone: string;
  company: string;
  dynamicVars?: Record<string, string>;
  status: "queued" | "scheduled" | "completed" | "failed";
  durationSec: number;
  score?: number;
  sessionId?: string;
  externalSid?: string;
  summary?: string;
}

export interface BatchCallPolicy {
  officeHours?: {
    enabled: boolean;
    timezone: string;
    weekdays: string[];
    start: string;
    end: string;
  };
  retry?: {
    retryOnFailed: boolean;
    checkRecentCalls: boolean;
    maxRetries: number;
    delaysMinutes: number[];
  };
}

export interface BatchCampaign {
  id: string;
  name: string;
  scenarioId: string;
  scenarioTitle: string;
  sipTrunkId?: string;
  scheduledTs?: string;
  callPolicy?: BatchCallPolicy;
  status: "scheduled" | "running" | "completed";
  createdAt: string;
  contacts: BatchCallContact[];
}

export interface PhoneNumberRecord {
  id: string;
  number: string;
  region: string;
  assignedScenarioId: string;
  assignedScenarioTitle: string;
  provider: "Browser SIP" | "Twilio PSTN";
  status: "Active" | "Paused";
}

export interface SipTrunkConfig {
  id: string;
  label: string;
  sipUri: string;
  twilioSid?: string;
  fromNumber?: string;
  status: "Connected" | "Standby";
}

export interface MeetingBotRecord {
  id: string;
  meetingUrl: string;
  platform: "Google Meet" | "Zoom" | "Microsoft Teams";
  botName: string;
  scenarioId: string;
  scenarioTitle: string;
  scheduledAt: string;
  status: "scheduled" | "joined" | "completed";
  transcriptPreview?: string[];
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  minutesRemaining: number;
  plan: "Unlimited" | "Enterprise" | "Free" | "Pro" | "Team";
  apiKey: string;
  affiliateCode: string;
  referralsCount: number;
  earningsUsd: number;
}

export interface ProviderSettings {
  geminiApiKey?: string;
  openaiApiKey?: string;
  deepgramApiKey?: string;
  cartesiaApiKey?: string;
  cartesiaVoiceId?: string;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  preferredBrain?: "auto" | "gemini" | "openai" | "ollama";
}

export interface LearningMistakeRecord {
  id: string;
  category:
    | "phrase_repetition"
    | "off_topic_disclaimer"
    | "gender_mismatch"
    | "failed_to_close"
    | "unverified_fact"
    | "user_correction";
  badReply: string;
  lesson: string;
  detectedAt: string;
}

export interface LearningExemplar {
  id: string;
  userCue: string;
  goodReply: string;
  score: number;
  createdAt: string;
}

export interface ScenarioLearningProfile {
  scenarioId: string;
  version: number;
  totalCallsAnalyzed: number;
  mistakesFixedCount: number;
  learnedLessons: string[];
  mistakes: LearningMistakeRecord[];
  exemplars: LearningExemplar[];
  qualityHistory: Array<{
    sessionId: string;
    score: number;
    mistakesFound: number;
    timestamp: string;
  }>;
  updatedAt: string;
}

export interface StoreData {
  scenarios: Scenario[];
  collections: Collection[];
  assistants: CopilotAssistant[];
  sessions: SessionRecord[];
  phoneCalls: PhoneCallRecord[];
  batchCampaigns?: BatchCampaign[];
  phoneNumbers?: PhoneNumberRecord[];
  sipTrunks?: SipTrunkConfig[];
  meetingBots: MeetingBotRecord[];
  users: UserAccount[];
  completedScenarioIds: string[];
  providerSettings?: ProviderSettings;
  learningProfiles?: Record<string, ScenarioLearningProfile>;
}
