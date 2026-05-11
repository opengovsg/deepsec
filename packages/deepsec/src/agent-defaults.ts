/**
 * Per-backend default models. Used when --model is not explicitly set.
 * Keep in sync with the DEFAULT_MODEL constants in each agent plugin.
 */
export function defaultModelForAgent(agentType: string): string {
  switch (agentType) {
    case "codex":
      return "gpt-5.5";
    default:
      return "claude-opus-4-7";
  }
}

/**
 * The only model identifier the OpenGovSG PAIR endpoint accepts today.
 * When `DEEPSEC_PAIR_API_KEY` is set we pin every claude-family run to
 * this — a stray --model would 404 at PAIR upstream and waste a batch.
 */
export const PAIR_MODEL = "claude-opus-4-6-v1:rsn";

export function isPairActive(): boolean {
  return !!process.env.DEEPSEC_PAIR_API_KEY;
}

/**
 * Resolve the model for an agent invocation. Honors an explicit --model
 * flag unless PAIR is configured, in which case PAIR_MODEL is forced
 * (with a warning if the requested model was different and non-empty).
 * Codex stays on its own default in PAIR mode — PAIR is Anthropic-shape
 * only and never serves codex traffic.
 */
export function resolveModel(requested: string | undefined, agentType: string): string {
  if (isPairActive() && agentType !== "codex") {
    if (requested && requested !== PAIR_MODEL) {
      console.warn(
        `[deepsec] DEEPSEC_PAIR_API_KEY is set — ignoring --model ${requested} and using ${PAIR_MODEL}.`,
      );
    }
    return PAIR_MODEL;
  }
  return requested ?? defaultModelForAgent(agentType);
}
