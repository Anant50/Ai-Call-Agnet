export interface LanguageOption {
  code: string;
  label: string;
  whisperCode: string;
  speechRecLang: string;
  edgeFemaleVoice: string;
  edgeMaleVoice: string;
  replyInstruction: string;
}

export const SPOKEN_LANGUAGES: LanguageOption[] = [
  {
    code: "en-US",
    label: "English (US)",
    whisperCode: "en",
    speechRecLang: "en-US",
    edgeFemaleVoice: "en-US-JennyNeural",
    edgeMaleVoice: "en-US-GuyNeural",
    replyInstruction: "Respond naturally in conversational American English.",
  },
  {
    code: "en-GB",
    label: "English (UK)",
    whisperCode: "en",
    speechRecLang: "en-GB",
    edgeFemaleVoice: "en-GB-SoniaNeural",
    edgeMaleVoice: "en-GB-RyanNeural",
    replyInstruction: "Respond naturally in conversational British English.",
  },
  {
    code: "en-IN",
    label: "English (India)",
    whisperCode: "en",
    speechRecLang: "en-IN",
    edgeFemaleVoice: "en-IN-NeerjaNeural",
    edgeMaleVoice: "en-IN-PrabhatNeural",
    replyInstruction: "Respond naturally in warm conversational Indian English.",
  },
  {
    code: "hi-IN",
    label: "Hindi (India)",
    whisperCode: "hi",
    speechRecLang: "hi-IN",
    edgeFemaleVoice: "hi-IN-SwaraNeural",
    edgeMaleVoice: "hi-IN-MadhurNeural",
    replyInstruction:
      "Always respond naturally in conversational Hindi (India). You may write clean Devanagari Hindi or simple everyday spoken Hinglish when banking/product terms are used—never use Chinese characters or English-only replies unless quoting a term.",
  },
  {
    code: "es-ES",
    label: "Spanish (Spain)",
    whisperCode: "es",
    speechRecLang: "es-ES",
    edgeFemaleVoice: "es-ES-ElviraNeural",
    edgeMaleVoice: "es-ES-AlvaroNeural",
    replyInstruction: "Respond naturally in conversational Spanish.",
  },
  {
    code: "fr-FR",
    label: "French (France)",
    whisperCode: "fr",
    speechRecLang: "fr-FR",
    edgeFemaleVoice: "fr-FR-DeniseNeural",
    edgeMaleVoice: "fr-FR-HenriNeural",
    replyInstruction: "Respond naturally in conversational French.",
  },
  {
    code: "de-DE",
    label: "German (Germany)",
    whisperCode: "de",
    speechRecLang: "de-DE",
    edgeFemaleVoice: "de-DE-KatjaNeural",
    edgeMaleVoice: "de-DE-ConradNeural",
    replyInstruction: "Respond naturally in conversational German.",
  },
  {
    code: "nl-NL",
    label: "Dutch (Netherlands)",
    whisperCode: "nl",
    speechRecLang: "nl-NL",
    edgeFemaleVoice: "nl-NL-ColetteNeural",
    edgeMaleVoice: "nl-NL-MaartenNeural",
    replyInstruction: "Respond naturally in conversational Dutch.",
  },
  {
    code: "pl-PL",
    label: "Polish (Poland)",
    whisperCode: "pl",
    speechRecLang: "pl-PL",
    edgeFemaleVoice: "pl-PL-ZofiaNeural",
    edgeMaleVoice: "pl-PL-MarekNeural",
    replyInstruction: "Respond naturally in conversational Polish.",
  },
  {
    code: "ru-RU",
    label: "Russian (Russia)",
    whisperCode: "ru",
    speechRecLang: "ru-RU",
    edgeFemaleVoice: "ru-RU-SvetlanaNeural",
    edgeMaleVoice: "ru-RU-DmitryNeural",
    replyInstruction: "Respond naturally in conversational Russian.",
  },
  {
    code: "hu-HU",
    label: "Hungarian (Hungary)",
    whisperCode: "hu",
    speechRecLang: "hu-HU",
    edgeFemaleVoice: "hu-HU-NoemiNeural",
    edgeMaleVoice: "hu-HU-TamasNeural",
    replyInstruction: "Respond naturally in conversational Hungarian.",
  },
  {
    code: "ja-JP",
    label: "Japanese (Japan)",
    whisperCode: "ja",
    speechRecLang: "ja-JP",
    edgeFemaleVoice: "ja-JP-NanamiNeural",
    edgeMaleVoice: "ja-JP-KeitaNeural",
    replyInstruction: "Respond naturally in conversational Japanese.",
  },
  {
    code: "ko-KR",
    label: "Korean (South Korea)",
    whisperCode: "ko",
    speechRecLang: "ko-KR",
    edgeFemaleVoice: "ko-KR-SunHiNeural",
    edgeMaleVoice: "ko-KR-InJoonNeural",
    replyInstruction: "Respond naturally in conversational Korean.",
  },
  {
    code: "zh-CN",
    label: "Mandarin Chinese (China, Simplified)",
    whisperCode: "zh",
    speechRecLang: "zh-CN",
    edgeFemaleVoice: "zh-CN-XiaoxiaoNeural",
    edgeMaleVoice: "zh-CN-YunxiNeural",
    replyInstruction: "Respond naturally in conversational Mandarin Chinese (Simplified).",
  },
  {
    code: "zh-TW",
    label: "Mandarin Chinese (Taiwan, Traditional)",
    whisperCode: "zh",
    speechRecLang: "zh-TW",
    edgeFemaleVoice: "zh-TW-HsiaoChenNeural",
    edgeMaleVoice: "zh-TW-YunJheNeural",
    replyInstruction: "Respond naturally in conversational Mandarin Chinese (Traditional).",
  },
  {
    code: "pt-BR",
    label: "Portuguese (Brazil)",
    whisperCode: "pt",
    speechRecLang: "pt-BR",
    edgeFemaleVoice: "pt-BR-FranciscaNeural",
    edgeMaleVoice: "pt-BR-AntonioNeural",
    replyInstruction: "Respond naturally in conversational Brazilian Portuguese.",
  },
  {
    code: "it-IT",
    label: "Italian (Italy)",
    whisperCode: "it",
    speechRecLang: "it-IT",
    edgeFemaleVoice: "it-IT-ElsaNeural",
    edgeMaleVoice: "it-IT-DiegoNeural",
    replyInstruction: "Respond naturally in conversational Italian.",
  },
  {
    code: "ar-AE",
    label: "Arabic (UAE)",
    whisperCode: "ar",
    speechRecLang: "ar-AE",
    edgeFemaleVoice: "ar-AE-FatimaNeural",
    edgeMaleVoice: "ar-AE-HamdanNeural",
    replyInstruction: "Respond naturally in conversational Arabic.",
  },
  {
    code: "bn-IN",
    label: "Bengali (India)",
    whisperCode: "bn",
    speechRecLang: "bn-IN",
    edgeFemaleVoice: "bn-IN-TanishaaNeural",
    edgeMaleVoice: "bn-IN-BashkarNeural",
    replyInstruction: "Respond naturally in conversational Bengali.",
  },
  {
    code: "ta-IN",
    label: "Tamil (India)",
    whisperCode: "ta",
    speechRecLang: "ta-IN",
    edgeFemaleVoice: "ta-IN-PallaviNeural",
    edgeMaleVoice: "ta-IN-ValluvarNeural",
    replyInstruction: "Respond naturally in conversational Tamil.",
  },
  {
    code: "te-IN",
    label: "Telugu (India)",
    whisperCode: "te",
    speechRecLang: "te-IN",
    edgeFemaleVoice: "te-IN-ShrutiNeural",
    edgeMaleVoice: "te-IN-MohanNeural",
    replyInstruction: "Respond naturally in conversational Telugu.",
  },
  {
    code: "mr-IN",
    label: "Marathi (India)",
    whisperCode: "mr",
    speechRecLang: "mr-IN",
    edgeFemaleVoice: "mr-IN-AarohiNeural",
    edgeMaleVoice: "mr-IN-ManoharNeural",
    replyInstruction: "Respond naturally in conversational Marathi.",
  },
  {
    code: "gu-IN",
    label: "Gujarati (India)",
    whisperCode: "gu",
    speechRecLang: "gu-IN",
    edgeFemaleVoice: "gu-IN-DhwaniNeural",
    edgeMaleVoice: "gu-IN-NiranjanNeural",
    replyInstruction: "Respond naturally in conversational Gujarati.",
  },
  {
    code: "ur-IN",
    label: "Urdu (India)",
    whisperCode: "ur",
    speechRecLang: "ur-IN",
    edgeFemaleVoice: "ur-IN-GulNeural",
    edgeMaleVoice: "ur-IN-SalmanNeural",
    replyInstruction: "Respond naturally in conversational Urdu.",
  },
];

export interface TranscriptionLanguageOption {
  code: string;
  label: string;
  whisperCode: string;
}

export const TRANSCRIPTION_LANGUAGES: TranscriptionLanguageOption[] = [
  { code: "auto", label: "Default (Multilingual)", whisperCode: "" },
  ...SPOKEN_LANGUAGES.map((l) => ({
    code: l.code,
    label: l.label,
    whisperCode: l.whisperCode,
  })),
];

export function resolveSpokenLanguage(codeOrLabel?: string): LanguageOption {
  if (!codeOrLabel) return SPOKEN_LANGUAGES[0];
  const lower = codeOrLabel.toLowerCase();
  return (
    SPOKEN_LANGUAGES.find(
      (l) =>
        l.code.toLowerCase() === lower ||
        l.label.toLowerCase() === lower ||
        l.whisperCode.toLowerCase() === lower
    ) ?? SPOKEN_LANGUAGES[0]
  );
}

export function resolveTranscriptionLanguage(
  transcriptionCode?: string,
  spokenCode?: string
): { code: string; label: string; whisperCode: string; speechRecLang: string } {
  if (transcriptionCode && transcriptionCode !== "auto") {
    const found = resolveSpokenLanguage(transcriptionCode);
    return {
      code: found.code,
      label: found.label,
      whisperCode: found.whisperCode,
      speechRecLang: found.speechRecLang,
    };
  }
  const spoken = resolveSpokenLanguage(spokenCode);
  return {
    code: "auto",
    label: "Default (Multilingual)",
    // If the user explicitly selected a non-English spoken language, guide Whisper toward that language when multilingual
    whisperCode: spoken.whisperCode !== "en" ? spoken.whisperCode : "",
    speechRecLang: spoken.speechRecLang,
  };
}

export function pickEdgeTtsVoice(
  spokenCode: string | undefined,
  gender: "female" | "male" | "neutral"
): string {
  const lang = resolveSpokenLanguage(spokenCode);
  return gender === "male" ? lang.edgeMaleVoice : lang.edgeFemaleVoice;
}
