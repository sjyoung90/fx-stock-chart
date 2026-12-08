import type { ExplanationStream } from "@/features/return-chart/api/request-explanation";
import type { ExplanationEvent, LlmMode } from "@/features/return-chart/lib/types";

export type ExplanationChannel = {
  stream: (signal: AbortSignal) => ExplanationStream;
  push: (event: ExplanationEvent) => Promise<void>;
  end: () => Promise<void>;
  fail: (error: unknown) => Promise<void>;
  lastSignal: () => AbortSignal | null;
};

type Delivery = { event: ExplanationEvent } | { error: unknown } | { done: true };

export function createExplanationChannel(mode: LlmMode | null = "mock"): ExplanationChannel {
  const queue: Delivery[] = [];
  let available = Promise.withResolvers<void>();
  let lastSignal: AbortSignal | null = null;

  async function send(delivery: Delivery) {
    queue.push(delivery);
    available.resolve();
  }

  return {
    stream(signal) {
      lastSignal = signal;
      async function* events() {
        const wake = () => available.resolve();
        signal.addEventListener("abort", wake, { once: true });
        try {
          for (;;) {
            if (signal.aborted)
              throw Object.assign(new DOMException("해설 요청을 중단했습니다.", "AbortError"), {
                cause: signal.reason,
              });
            const item = queue.shift();
            if (!item) {
              await available.promise;
              available = Promise.withResolvers<void>();
              continue;
            }
            if ("error" in item) throw item.error;
            if ("done" in item) return;
            yield item.event;
          }
        } finally {
          signal.removeEventListener("abort", wake);
        }
      }
      return { mode, events: events() };
    },
    push: (event) => send({ event }),
    end: () => send({ done: true }),
    fail: (error) => send({ error }),
    lastSignal: () => lastSignal,
  };
}
