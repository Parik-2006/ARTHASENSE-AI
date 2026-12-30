import type { Evidence } from "./evidence";
import { topics } from "./evidence";
type Session = { prompt: (input: string, options: { signal: AbortSignal }) => Promise<string>; destroy: () => void };
type Runtime = { availability: () => Promise<string>; create: (options: { signal: AbortSignal }) => Promise<Session> };
type Policy = {
  route: "device" | "external";
  cost: "zero" | "unknown" | "paid";
  enabled: boolean;
  model: string;
  scope: "public" | "private";
};
export const device: Policy = {
  route: "device",
  cost: "zero",
  enabled: true,
  model: "browser-prompt",
  scope: "public",
};
export function browserModel() {
  return (globalThis as typeof globalThis & { LanguageModel?: Runtime }).LanguageModel;
}
export function allowed(policy: Policy) {
  return (
    policy.enabled &&
    policy.route === "device" &&
    policy.cost === "zero" &&
    policy.model === "browser-prompt" &&
    policy.scope === "public"
  );
}
export function clauses(point: Evidence) {
  return [
    topics[point.code],
    point.metric === "level"
      ? "Read this as a level, not a growth rate."
      : point.metric === "annual"
        ? "Compare with the same period one year earlier."
        : "Compare with the preceding period.",
    point.derived ? "This change uses two compatible published levels." : "The publisher reports this reading.",
    "Check the observation period and publication date separately.",
  ];
}
// The model may compose only a plan. User text, dates, figures and citations never enter its prompt.
export function validate(raw: string, point: Evidence) {
  if (!/^\[[0-3],[0-3]\]$/.test(raw.trim()) || raw.length > 20) return null;
  const [first, second] = JSON.parse(raw);
  if (first === second) return null;
  const list = clauses(point);
  return [list[first], list[second]].join(" ");
}
export function channel() {
  let used = 0,
    cooldown = 0,
    busy = false;
  return async (point: Evidence, signal: AbortSignal, model = browserModel(), policy = device) => {
    if (
      !allowed(policy) ||
      !model ||
      used >= 5 ||
      busy ||
      Date.now() < cooldown ||
      signal.aborted ||
      !point.proof.releaseKey ||
      !Number.isFinite(point.value)
    )
      return null;
    busy = true;
    used++;
    const timer = AbortSignal.timeout(6000),
      guard = AbortSignal.any([timer, signal]);
    let session: Session | undefined;
    try {
      const work = async () => {
        if ((await model.availability()) !== "available" || guard.aborted) return null;
        const handle = await model.create({ signal: guard });
        if (guard.aborted) {
          handle.destroy();
          return null;
        }
        session = handle;
        const raw = await session.prompt(
          "Choose two different clauses in teaching order. Return only two zero-based indices as compact JSON such as [1,0]. " +
            JSON.stringify(clauses(point)),
          { signal: guard },
        );
        return guard.aborted ? null : validate(raw, point);
      };
      const result = await Promise.race([
        work(),
        new Promise<null>((resolve) => guard.addEventListener("abort", () => resolve(null), { once: true })),
      ]);
      if (!result) cooldown = Date.now() + 30000;
      return result;
    } catch {
      cooldown = Date.now() + 30000;
      return null;
    } finally {
      busy = false;
      session?.destroy();
    }
  };
}
