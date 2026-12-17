"use server";

import { headers } from "next/headers";
import { currentOrganiser } from "@/lib/planner/server";
import { requestAdvice } from "@/lib/planner/openrouter";
import { adviceInput, type AdviceInput } from "@/lib/planner/advice";

const lastRequest = new Map<string, number>();
export async function suggestTask(input: AdviceInput, localPreview = false) {
  const h = await headers();
  const host = h.get("host") || "";
  const preview =
    process.env.NODE_ENV === "development" &&
    localPreview === true &&
    /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host) &&
    h.get("origin") === "http://" + host;
  const actor = preview ? "preview" : (await currentOrganiser()).me;
  const parsed = adviceInput.safeParse(input);
  if (!parsed.success)
    return { error: "Enter a title and up to 12 non-empty steps." };
  if (!process.env.OPENROUTER_API_KEY)
    return {
      error:
        "OpenRouter is not configured. You can still assign tasks manually.",
    };
  if (Date.now() - (lastRequest.get(actor) ?? 0) < 5000)
    return {
      error: "Wait a few seconds before requesting another suggestion.",
    };
  lastRequest.set(actor, Date.now());
  try {
    return { advice: await requestAdvice(parsed.data) };
  } catch (e) {
    const detail =
      e instanceof Error && /^Model HTTP \d+$/.test(e.message)
        ? e.message
        : "No valid response";
    return {
      error: detail + " from OpenRouter. Try again or assign tasks manually.",
    };
  }
}
