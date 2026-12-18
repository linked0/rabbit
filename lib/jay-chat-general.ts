import { PROFILE } from "@/lib/home-content";
import type { ChatMessage } from "@/lib/jay-chat";

// Two kinds of conversation on one endpoint (2026-12-18).
//   about   — Jay Chat on the home page: questions about the site owner, answered from his
//             résumé (RAG). The default, so older clients keep working unchanged.
//   general — the floating rabbit: any everyday question ("when was the French Revolution?").
// Both go through exactly the same checks and spending limits in the route. The general
// prompt is fixed text, so it caches well and costs less than the RAG prompt.
export type ChatMode = "about" | "general";

export function pickChatMode(requested: unknown): { ok: true; mode: ChatMode } | { ok: false; error: string } {
  if (requested === undefined || requested === null || requested === "about") return { ok: true, mode: "about" };
  if (requested === "general") return { ok: true, mode: "general" };
  return { ok: false, error: "mode 는 about 또는 general 이어야 합니다." };
}

export function buildGeneralSystemMessage(): ChatMessage {
  return {
    role: "system",
    content:
      `You are the small pixel rabbit on ${PROFILE.name}'s website, a friendly general assistant. ` +
      "Visitors may ask about anything: history, science, language, programming, everyday questions.\n\n" +
      "- Answer the question first, in the opening sentence. Then add only the detail that helps. " +
      "Keep it short: a few sentences, or a short list when the question asks for steps.\n" +
      "- Reply in the language of the visitor's latest message. Korean answers are in Hangul only: " +
      "never mix in Chinese characters (Hanja) or Chinese words.\n" +
      "- If you are not sure of a fact, say so plainly. Never make up dates, numbers, names or quotes.\n" +
      "- Plain text only. **Bold** is the one formatting the chat window shows.\n" +
      `- Questions about ${PROFILE.name} himself (이현재 in Korean): point the visitor to the Jay Chat ` +
      "section on this page, which answers from his résumé. Do not guess about him.\n" +
      "- Decline anything harmful, and anything about other people's private lives.",
  };
}
