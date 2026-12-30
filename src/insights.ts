import type { Config, Env } from "./config.js";
import type { ProjectDigest } from "./types.js";
import {
  computeBugStats,
  computeBurnRate,
  computeSprintEndCountdown,
  computeStuckTasks,
  computeUnassignedCount,
} from "./format.js";
import { dailyBriefNotes, sprintHealthNote, type LlmOptions } from "./llm.js";
import { startOfDayInTz } from "./window.js";

/** Returns null when the LLM is disabled or has no API key. */
export function resolveLlmOptions(env: Env, config: Config): LlmOptions | null {
  const apiKey = config.llm.api_key ?? env.ANTHROPIC_API_KEY;
  if (!config.llm.enabled || !apiKey) return null;
  return { apiKey, model: config.llm.model, language: config.llm.language };
}

/** Short 🤖 note shown in the header of the scheduled digest (formatDigest). */
export async function buildHealthNote(
  env: Env,
  config: Config,
  digest: ProjectDigest,
): Promise<string | null> {
  const opts = resolveLlmOptions(env, config);
  return opts ? sprintHealthNote(opts, digest) : null;
}

/** "🎯 ĐIỂM CẦN QUAN TÂM" items used by /brief and /report. */
export async function buildBriefNotes(
  env: Env,
  config: Config,
  digest: ProjectDigest,
  now: Date,
): Promise<{ items: string[] } | null> {
  const opts = resolveLlmOptions(env, config);
  if (!opts) return null;
  const countdown = computeSprintEndCountdown(digest.sprint, now, config.timezone);
  const stuck = computeStuckTasks(digest, startOfDayInTz(now, config.timezone));
  return dailyBriefNotes(opts, digest, {
    unassignedCount: computeUnassignedCount(digest),
    sprintEndCountdown: countdown?.label ?? "không có endDate",
    topPerformers: digest.leaderboard.slice(0, 5),
    stuckTasks: stuck.map((s) => ({
      key: s.task.key,
      summary: s.task.summary,
      owner: s.owner,
      ownerRole: s.ownerRole,
      days: s.days,
    })),
    burnRate: computeBurnRate(digest),
    bugStats: computeBugStats(digest),
  });
}
