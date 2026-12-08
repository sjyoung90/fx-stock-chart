import type { ExplanationEvent } from "./types";

export function encodeSseEvent({ type, ...data }: ExplanationEvent): string {
  return `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
}
