import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";

import { requestExplanation } from "@/features/return-chart/api/request-explanation";
import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import type { LlmMode, RateHistoryResult } from "@/features/return-chart/lib/types";
import { scrollElement } from "@/test-utils/dom-events";
import { createExplanationChannel } from "@/test-utils/explanation-channel";

import { ExplanationPanel } from "../explanation-panel";

jest.mock("@/features/return-chart/api/request-explanation", () => ({
  requestExplanation: jest.fn(),
}));

const request = jest.mocked(requestExplanation);
const RANGE = { start: "2025-07-28", end: "2026-07-28" };
const POINTS = [
  { date: RANGE.start, price: 100 },
  { date: RANGE.end, price: 122 },
];
const SUCCESS: RateHistoryResult = {
  status: "success",
  points: [
    { date: RANGE.start, rate: 1360 },
    { date: RANGE.end, rate: 1440 },
  ],
};
const NOTICE = "AI 생성 · 샘플 주가와 ECB 기준환율 기반 · 투자 조언 아님";

function prepareStream(mode: LlmMode = "mock") {
  const channel = createExplanationChannel(mode);
  request.mockImplementationOnce(async (_selection, { signal }) => channel.stream(signal));
  return channel;
}

async function setup(ratesPromise = Promise.resolve(SUCCESS)) {
  const props = {
    selection: { symbol: "HLVR", period: "1y" },
    points: POINTS,
    range: RANGE,
    ratesPromise,
  } satisfies Parameters<typeof ExplanationPanel>[0];
  const view = await act(async () => render(<ExplanationPanel {...props} />));
  const region = within(screen.getByRole("region", { name: "AI 해설" }));
  return { ...view, region, props, user: userEvent.setup() };
}

beforeEach(() => request.mockReset());

describe("ExplanationPanel", () => {
  it("생성하면 상태와 같은 버튼을 유지하며 스트리밍하고 완료 문구를 표시한다", async () => {
    const channel = prepareStream();
    const { region, user } = await setup();
    const status = region.getByRole("status");
    const button = region.getByRole("button", { name: "AI 해설 생성" });
    expect(status).toBeEmptyDOMElement();
    expect(button).not.toHaveFocus();
    expect(region.queryByText("예시 응답(Mock)")).not.toBeInTheDocument();
    expect(region.getByText(NOTICE)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();

    await user.click(button);

    expect(status).toHaveTextContent("해설을 준비하는 중…");
    expect(region.getByRole("button", { name: "중단" })).toBe(button);
    expect(button).toHaveFocus();
    expect(region.getByText("예시 응답(Mock)")).toBeInTheDocument();
    const body = region.getByRole("region", { name: "AI 해설 본문" });
    expect(body).toHaveAttribute("aria-live", "off");
    expect(body).toHaveAttribute("aria-busy", "true");
    expect(body.querySelector('div[aria-hidden="true"]')).toBeInTheDocument();

    const onStatusChange = jest.fn();
    const observer = new MutationObserver(onStatusChange);
    observer.observe(status, { subtree: true, characterData: true, childList: true });
    try {
      for (const text of ["첫 조각", ", 두 번째", ", 마지막 조각"]) {
        await act(async () => channel.push({ type: "delta", text }));
        expect(status).toHaveTextContent("해설을 생성하는 중…");
      }
      expect(onStatusChange).toHaveBeenCalledTimes(1);
    } finally {
      observer.disconnect();
    }
    expect(body).toHaveTextContent("첫 조각, 두 번째, 마지막 조각");
    expect(body.querySelector('div[aria-hidden="true"]')).not.toBeInTheDocument();
    expect(body.querySelector('p > span[aria-hidden="true"]')).toBeInTheDocument();

    await act(async () => channel.push({ type: "done", isMock: true, isTruncated: true }));

    expect(status).toHaveTextContent("해설 생성이 끝났습니다");
    expect(body).toHaveAttribute("aria-busy", "false");
    expect(body.querySelector('p > span[aria-hidden="true"]')).not.toBeInTheDocument();
    expect(body).toHaveTextContent("길이 제한으로 잘렸을 수 있습니다.");
    expect(region.getByRole("button", { name: "다시 생성" })).toBe(button);
    expect(button).toHaveFocus();
    expect(region.getByText(NOTICE)).toBeInTheDocument();
  });

  it("스트리밍 중 위로 스크롤하면 고정을 풀고 맨 아래로 이동하면 본문에 포커스를 둔다", async () => {
    const channel = prepareStream();
    const { region, user } = await setup();
    const jump = { name: "맨 아래로" };
    await user.click(region.getByRole("button", { name: "AI 해설 생성" }));
    const body = region.getByRole("region", { name: "AI 해설 본문" });
    let scrollHeight = 300;
    Object.defineProperties(body, {
      scrollHeight: { get: () => scrollHeight },
      clientHeight: { value: 100 },
    });
    expect(body).toHaveAttribute("tabindex", "0");
    expect(region.queryByRole("button", jump)).not.toBeInTheDocument();

    await act(async () => channel.push({ type: "delta", text: "첫 조각" }));
    expect(region.queryByRole("button", jump)).not.toBeInTheDocument();
    scrollElement(body, 50);
    const jumpButton = region.getByRole("button", jump);
    scrollHeight = 350;
    await act(async () => channel.push({ type: "delta", text: ", 추가 조각" }));

    expect(body.scrollTop).toBe(50);
    await user.tab();
    expect(body).toHaveFocus();
    await user.tab();
    expect(jumpButton).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(body).toHaveFocus();
    expect(body.scrollTop).toBe(scrollHeight);
    expect(jumpButton).not.toBeInTheDocument();

    scrollElement(body, 50);
    expect(region.getByRole("button", jump)).toBeInTheDocument();
    await act(async () => channel.push({ type: "done", isMock: true, isTruncated: false }));

    expect(region.queryByRole("button", jump)).not.toBeInTheDocument();
  });

  it.each(["중단", "오류"])("%s 때 받은 내용을 남기고 새 요청 때 지운다", async (outcome) => {
    const channel = prepareStream("openai");
    const { region, user } = await setup();
    const button = region.getByRole("button", { name: "AI 해설 생성" });
    await user.click(button);
    await act(async () => channel.push({ type: "delta", text: "받은 부분" }));

    if (outcome === "중단") await user.click(button);
    else await act(async () => channel.push(toErrorEvent("upstream_error")));

    const status = outcome === "중단" ? "중단됨" : "오류로 일부만 생성되었습니다";
    const action = outcome === "중단" ? "다시 생성" : "다시 시도";
    expect(region.getByRole("status")).toHaveTextContent(status);
    expect(region.getByText("받은 부분")).toBeInTheDocument();
    expect(region.getByText(/받은 부분까지만 보입니다/)).toBeInTheDocument();
    expect(region.getByRole("button", { name: action })).toBe(button);
    expect(region.queryByText("예시 응답(Mock)")).not.toBeInTheDocument();

    prepareStream("openai");
    await user.click(button);

    expect(region.queryByText("받은 부분")).not.toBeInTheDocument();
    expect(region.getByRole("status")).toHaveTextContent("해설을 준비하는 중…");
  });

  it("첫 조각 전에 실패하면 재시도 버튼으로 포커스를 옮기고 다시 시작한다", async () => {
    const channel = prepareStream();
    const { region, user } = await setup();
    const button = region.getByRole("button", { name: "AI 해설 생성" });
    await user.click(button);

    await act(async () => channel.push(toErrorEvent("timeout")));

    expect(button).not.toBeInTheDocument();
    expect(region.getByRole("status")).toHaveTextContent("해설을 만들지 못했습니다");
    expect(region.getByText(/응답이 제때 오지 않았습니다/)).toBeInTheDocument();
    expect(region.queryByRole("region", { name: "AI 해설 본문" })).not.toBeInTheDocument();
    const retry = region.getByRole("button", { name: "다시 시도" });
    expect(retry).toHaveFocus();

    prepareStream();
    await user.click(retry);

    expect(region.getByRole("button", { name: "중단" })).toHaveFocus();
  });

  it.each<[string, RateHistoryResult | null, string]>([
    ["로딩", null, "환율을 불러오면 쓸 수 있습니다."],
    ["실패", { status: "error", reason: "network" }, "환율을 불러오지 못해 쓸 수 없습니다."],
    ["빈 데이터", { status: "empty" }, "환율을 불러오지 못해 쓸 수 없습니다."],
    [
      "비교할 날짜 없음",
      { status: "success", points: [{ date: RANGE.end, rate: 1440 }] },
      "환율을 불러오지 못해 쓸 수 없습니다.",
    ],
  ])("환율이 %s이면 생성 버튼을 비활성화하고 이유를 연결한다", async (_state, result, reason) => {
    const { region, user } = await setup(result ? Promise.resolve(result) : new Promise(() => {}));
    const button = region.getByRole("button", { name: "AI 해설 생성" });

    await user.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(reason);
    expect(region.getByText(NOTICE)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it("패널 key를 바꾸면 이전 요청을 중단하고 대기 상태로 돌아간다", async () => {
    const channel = prepareStream();
    const { props, region, rerender, user } = await setup();
    await user.click(region.getByRole("button", { name: "AI 해설 생성" }));
    await act(async () => channel.push({ type: "delta", text: "이전 요청" }));

    await act(async () => rerender(<ExplanationPanel key="HLVR-1y-1" {...props} />));

    expect(channel.lastSignal()?.aborted).toBe(true);
    const next = within(screen.getByRole("region", { name: "AI 해설" }));
    expect(next.getByRole("button", { name: "AI 해설 생성" })).toBeEnabled();
    expect(next.queryByText("이전 요청")).not.toBeInTheDocument();
    expect(next.queryByText("예시 응답(Mock)")).not.toBeInTheDocument();
  });

  it("대기·스트리밍·실패 화면에 접근성 위반이 없다", async () => {
    const channel = prepareStream();
    const { container, region, user } = await setup();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(region.getByRole("button", { name: "AI 해설 생성" }));
    await act(async () => channel.push({ type: "delta", text: "생성 중인 해설" }));
    expect(await axe(container)).toHaveNoViolations();

    await user.click(region.getByRole("button", { name: "중단" }));
    const retry = prepareStream();
    await user.click(region.getByRole("button", { name: "다시 생성" }));
    await act(async () => retry.push(toErrorEvent("stream_interrupted")));
    expect(region.getByRole("status")).toHaveTextContent("해설을 만들지 못했습니다");
    expect(await axe(container)).toHaveNoViolations();
  });
});
