import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import type {
  ExplanationEvent,
  ExplanationInput,
  MockScenario,
} from "@/features/return-chart/lib/types";

export type MockTiming = {
  openDelayMs: number;
  slowStartDelayMs: number;
  chunkIntervalMs: number;
  chunkSize: number;
  failAfterRatio: number;
};
export const MOCK_TIMING: MockTiming = {
  openDelayMs: 300,
  slowStartDelayMs: 6000,
  chunkIntervalMs: 40,
  chunkSize: 12,
  failAfterRatio: 0.4,
};

function wait(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const abort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve(true);
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

export function buildMockExplanation({
  priceReturn,
  fxReturn,
  crossTerm,
  krwReturn,
  fxImpact,
  fxPart,
}: ExplanationInput): string {
  return [
    `원화 수익률은 주가 수익률과 환율 변동률을 더한 값이 아니라 곱해서 나온 값입니다. 이 기간 주가 수익률은 ${priceReturn}, 환율 변동률은 ${fxReturn}이고, 두 변동이 곱해지며 생긴 교차항이 ${crossTerm}입니다. 그래서 원화 수익률은 ${krwReturn}입니다.`,
    `환율 영향(${fxImpact})은 환율 몫(${fxPart})과 교차항(${crossTerm})의 합입니다. 원화 수익률(${krwReturn})에서 주가 수익률(${priceReturn})을 뺀 값과도 같습니다. 환율 몫은 환율만으로 생긴 변화이고, 교차항은 주가 변동에 환율 변동이 다시 적용되어 생긴 몫입니다.`,
    "읽을 때 유의할 점이 있습니다. 이 수치는 기간의 시작일과 종료일 값만 비교한 것이라 그 사이의 움직임은 담지 않습니다. 환율은 ECB 기준환율로 영업일 하루에 한 번 정해지므로, 주가 거래일에 환율 값이 없으면 직전 영업일 값을 씁니다. 주가는 샘플 데이터입니다.",
  ].join("\n\n");
}

export async function* streamMockExplanation(
  input: ExplanationInput,
  scenario: MockScenario,
  signal: AbortSignal,
  timing = MOCK_TIMING,
): AsyncGenerator<ExplanationEvent, void, undefined> {
  const openDelay = scenario === "slow-start" ? timing.slowStartDelayMs : timing.openDelayMs;
  if (!(await wait(openDelay, signal))) return;

  const chars = Array.from(buildMockExplanation(input));
  const chunkCount = Math.ceil(chars.length / timing.chunkSize);
  const isPartial = scenario === "mid-error" || scenario === "truncated";
  const limit = isPartial ? Math.ceil(chunkCount * timing.failAfterRatio) : chunkCount;
  for (let chunk = 0; chunk < limit; chunk++) {
    if (chunk > 0 && !(await wait(timing.chunkIntervalMs, signal))) return;
    if (signal.aborted) return;
    const start = chunk * timing.chunkSize;
    yield { type: "delta", text: chars.slice(start, start + timing.chunkSize).join("") };
  }
  if (signal.aborted || scenario === "truncated") return;
  yield scenario === "mid-error"
    ? toErrorEvent("upstream_error")
    : { type: "done", isMock: true, isTruncated: false };
}
