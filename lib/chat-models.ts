import { auth } from "@/auth";
import { chatModelChoices, openModel, type ChatModelChoice } from "./ai-provider";

/// 페이지에 넘길 Jay Chat 선택지. 공개 사이트에서 jayi 를 로그인한 사람만 쓸 수 있을 때(D2)만 세션을 본다 —
/// 그 밖에는 auth() 를 부르지 않는다.
export async function chatModelsForViewer(env: Record<string, string | undefined> = process.env): Promise<ChatModelChoice[]> {
  const needsSession = Boolean(env.K_SERVICE) && env.JAYI_FOR !== "everyone" && openModel(env) !== null;
  const signedIn = needsSession ? Boolean((await auth())?.user) : false;
  return chatModelChoices(env, { signedIn });
}
