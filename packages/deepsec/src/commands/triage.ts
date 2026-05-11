import type { Severity } from "@deepsec/core";
import { readProjectConfig } from "@deepsec/core";
import { triage } from "@deepsec/processor";
import { isPairActive, PAIR_MODEL } from "../agent-defaults.js";
import { BOLD, CYAN, DIM, GREEN, RED, RESET, YELLOW } from "../formatters.js";
import { assertAgentCredential } from "../preflight.js";
import { resolveProjectId } from "../resolve-project-id.js";

export async function triageCommand(opts: {
  projectId?: string;
  severity?: string;
  force?: boolean;
  limit?: number;
  concurrency?: number;
  model?: string;
}) {
  const projectId = resolveProjectId(opts.projectId);
  readProjectConfig(projectId);
  const severity = (opts.severity ?? "MEDIUM") as Severity;
  // Two paths:
  //   PAIR mode (DEEPSEC_PAIR_API_KEY set)  → force PAIR_MODEL; PAIR only
  //                                           serves that one id, so any
  //                                           --model would 404 upstream.
  //   non-PAIR mode (AI Gateway / direct)   → keep upstream's sonnet
  //                                           default; cheaper, and
  //                                           triage doesn't read code.
  let model: string;
  if (isPairActive()) {
    if (opts.model && opts.model !== PAIR_MODEL) {
      console.warn(
        `[deepsec] DEEPSEC_PAIR_API_KEY is set — ignoring --model ${opts.model} and using ${PAIR_MODEL}.`,
      );
    }
    model = PAIR_MODEL;
  } else {
    model = opts.model ?? "claude-sonnet-4-6";
  }

  // Triage uses Anthropic directly — no codex path here.
  assertAgentCredential("claude-agent-sdk");

  console.log(
    `${BOLD}Triaging${RESET} ${severity} findings for project ${BOLD}${projectId}${RESET}`,
  );
  console.log(`  Model: ${model} (lightweight — no code reading)`);
  if (opts.force) console.log(`  ${YELLOW}Force re-triaging already-triaged findings${RESET}`);
  console.log();

  const result = await triage({
    projectId,
    severity,
    force: opts.force,
    limit: opts.limit,
    concurrency: opts.concurrency,
    model,
    onProgress(progress) {
      switch (progress.type) {
        case "batch_started":
          console.log(`${BOLD}${progress.message}${RESET}`);
          break;
        case "batch_complete":
          console.log(`  ${DIM}${progress.message}${RESET}`);
          break;
        case "all_complete":
          console.log(`\n${DIM}${progress.message}${RESET}`);
          break;
      }
    },
  });

  console.log();
  console.log(`${GREEN}Triage complete.${RESET}`);
  console.log(
    `  ${RED}P0: ${result.p0}${RESET}  ${YELLOW}P1: ${result.p1}${RESET}  ${CYAN}P2: ${result.p2}${RESET}  ${DIM}skip: ${result.skip}${RESET}`,
  );
}
