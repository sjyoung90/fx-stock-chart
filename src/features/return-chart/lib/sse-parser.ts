export type SseMessage = { event: string; data: string };
export type SseParser = { push(text: string): SseMessage[] };

export function createSseParser(): SseParser {
  let pending = "";
  let afterCR = false;
  let event = "";
  let data: string[] = [];

  return {
    push(text) {
      if (!text) return [];
      // ADR-0006: 앞 조각의 CR 뒤에 온 LF를 별도 줄 끝으로 세지 않는다.
      const chunk = afterCR && text.startsWith("\n") ? text.slice(1) : text;
      afterCR = chunk.endsWith("\r");
      const lines = (pending + chunk).split(/\r\n|\r|\n/);
      pending = lines.pop() ?? "";
      const messages: SseMessage[] = [];
      for (const line of lines) {
        if (line === "") {
          if (data.length) messages.push({ event: event || "message", data: data.join("\n") });
          event = "";
          data = [];
          continue;
        }
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "event") event = value;
        if (field === "data") data.push(value);
      }
      return messages;
    },
  };
}

export async function* readSseMessages(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseMessage, void, undefined> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  const parser = createSseParser();
  let reachedEnd = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        reachedEnd = true;
        yield* parser.push(decoder.decode());
        return;
      }
      yield* parser.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    // 리더 정리 실패로 원래 읽기 오류나 소비자의 종료를 덮지 않는다.
    if (!reachedEnd) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
