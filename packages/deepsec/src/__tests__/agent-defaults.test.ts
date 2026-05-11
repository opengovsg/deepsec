import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultModelForAgent, PAIR_MODEL, resolveModel } from "../agent-defaults.js";

describe("resolveModel", () => {
  let saved: string | undefined;
  let warnSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    saved = process.env.DEEPSEC_PAIR_API_KEY;
    delete process.env.DEEPSEC_PAIR_API_KEY;
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.DEEPSEC_PAIR_API_KEY;
    else process.env.DEEPSEC_PAIR_API_KEY = saved;
    warnSpy.mockRestore();
  });

  it("returns the per-agent default when nothing is requested", () => {
    expect(resolveModel(undefined, "claude-agent-sdk")).toBe("claude-opus-4-7");
    expect(resolveModel(undefined, "codex")).toBe("gpt-5.5");
  });

  it("honors an explicit --model when PAIR is not active", () => {
    expect(resolveModel("claude-sonnet-4-6", "claude-agent-sdk")).toBe("claude-sonnet-4-6");
    expect(resolveModel("gpt-5.4", "codex")).toBe("gpt-5.4");
  });

  it("forces PAIR_MODEL on the claude side when DEEPSEC_PAIR_API_KEY is set", () => {
    process.env.DEEPSEC_PAIR_API_KEY = "pair-key";
    expect(resolveModel(undefined, "claude-agent-sdk")).toBe(PAIR_MODEL);
  });

  it("ignores --model and warns when a different model is requested under PAIR", () => {
    process.env.DEEPSEC_PAIR_API_KEY = "pair-key";
    expect(resolveModel("claude-opus-4-7", "claude-agent-sdk")).toBe(PAIR_MODEL);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatch(/ignoring --model claude-opus-4-7/);
  });

  it("does not warn when the requested model matches PAIR_MODEL", () => {
    process.env.DEEPSEC_PAIR_API_KEY = "pair-key";
    expect(resolveModel(PAIR_MODEL, "claude-agent-sdk")).toBe(PAIR_MODEL);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("leaves codex on its own default under PAIR", () => {
    // PAIR is Anthropic-shape only; codex traffic doesn't route through it.
    process.env.DEEPSEC_PAIR_API_KEY = "pair-key";
    expect(resolveModel(undefined, "codex")).toBe("gpt-5.5");
    expect(resolveModel("gpt-5.4", "codex")).toBe("gpt-5.4");
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe("defaultModelForAgent", () => {
  it("returns the claude default for unknown agent types", () => {
    expect(defaultModelForAgent("claude-agent-sdk")).toBe("claude-opus-4-7");
    expect(defaultModelForAgent("anything-else")).toBe("claude-opus-4-7");
  });

  it("returns gpt-5.5 for codex", () => {
    expect(defaultModelForAgent("codex")).toBe("gpt-5.5");
  });
});
