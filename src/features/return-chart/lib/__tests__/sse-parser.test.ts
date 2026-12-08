/** @jest-environment node */
import { createSseParser, readSseMessages } from "../sse-parser";

const encoder = new TextEncoder();

describe("createSseParser", () => {
  it("한 이벤트를 여러 조각으로 보내면 빈 줄까지 기다렸다가 내보낸다", () => {
    const parser = createSseParser();

    expect(parser.push("eve")).toEqual([]);
    expect(parser.push("nt: delta\ndata: 한")).toEqual([]);
    expect(parser.push("글\n")).toEqual([]);
    expect(parser.push("\n")).toEqual([{ event: "delta", data: "한글" }]);
  });

  it("CR과 LF를 조각 사이로 나누면 줄 끝을 한 번으로 처리한다", () => {
    const parser = createSseParser();

    expect(parser.push("event: delta\r\ndata: 앞\r")).toEqual([]);
    expect(parser.push("")).toEqual([]);
    expect(parser.push("\ndata: 뒤\r\r")).toEqual([{ event: "delta", data: "앞\n뒤" }]);
    expect(parser.push("\ndata: 셋\n\n")).toEqual([{ event: "message", data: "셋" }]);
  });

  it("주석·다른 필드·데이터 없는 블록을 섞으면 데이터 이벤트만 순서대로 내보낸다", () => {
    const parser = createSseParser();

    const events = parser.push(
      ": ping\r\nid: 7\nretry: 200\nunknown: x\nevent: unused\n\n" +
        "data:  앞  \ndata 끝\ndata: 마지막: 값\n\nevent\ndata\n\n",
    );

    expect(events).toEqual([
      { event: "message", data: " 앞  \n마지막: 값" },
      { event: "message", data: "" },
    ]);
  });
});

describe("readSseMessages", () => {
  it("한글의 UTF-8 바이트를 나누고 마지막 빈 줄을 생략하면 완결된 이벤트만 내보낸다", async () => {
    const bytes = encoder.encode("event: delta\ndata: 한\n\nevent: done\ndata: 무시\n");
    const cut = encoder.encode("event: delta\ndata: ").length;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, cut + 1));
        controller.enqueue(bytes.slice(cut + 1));
        controller.close();
      },
    });

    const messages = await Array.fromAsync(readSseMessages(body));

    expect(messages).toEqual([{ event: "delta", data: "한" }]);
    expect(body.locked).toBe(false);
  });

  it("소비자가 중간에 멈추면 읽기를 취소하고 락을 해제한다", async () => {
    const cancel = jest.fn(() => {
      throw new Error("취소 실패");
    });
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(encoder.encode("data: 값\n\n")),
      cancel,
    });
    const events = readSseMessages(body);
    await events.next();

    await events.return();

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(body.locked).toBe(false);
  });

  it("읽기가 실패하면 원래 오류를 그대로 전달한다", async () => {
    const failure = new Error("읽기 실패");
    const body = new ReadableStream<Uint8Array>({
      pull: (controller) => controller.error(failure),
    });

    await expect(readSseMessages(body).next()).rejects.toBe(failure);
    expect(body.locked).toBe(false);
  });
});
