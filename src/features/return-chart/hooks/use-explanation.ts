import { useEffect, useReducer, useRef } from "react";

import {
  ExplanationRequestError,
  requestExplanation,
} from "@/features/return-chart/api/request-explanation";
import {
  INITIAL_EXPLANATION_STATE,
  reduceExplanation,
} from "@/features/return-chart/lib/explanation-state";
import type { ExplanationRequest } from "@/features/return-chart/lib/types";

export const CLIENT_TIMEOUT_MS = 50_000;
const USER_CANCEL = Symbol("USER_CANCEL");
const TIMEOUT = Symbol("TIMEOUT");
const DISPOSE = Symbol("DISPOSE");

type Session = { requestId: number; controller: AbortController | null };

export function useExplanation(request: ExplanationRequest) {
  const [state, dispatch] = useReducer(reduceExplanation, INITIAL_EXPLANATION_STATE);
  const ref = useRef<Session>({ requestId: 0, controller: null });

  useEffect(() => {
    const session = ref.current;
    return () => {
      session.requestId++;
      session.controller?.abort(DISPOSE);
      session.controller = null;
    };
  }, []);

  function start() {
    const session = ref.current;
    if (session.controller) return;
    const requestId = ++session.requestId;
    const controller = new AbortController();
    const { signal } = controller;
    session.controller = controller;
    dispatch({ type: "start" });
    const timer = setTimeout(() => controller.abort(TIMEOUT), CLIENT_TIMEOUT_MS);
    const mockScenario = new URLSearchParams(window.location.search).get("mock");

    async function read() {
      try {
        const { mode, events } = await requestExplanation(request, { signal, mockScenario });
        if (session.requestId !== requestId) return;
        signal.throwIfAborted();
        dispatch({ type: "open", mode });
        for await (const event of events) {
          if (session.requestId !== requestId) return;
          signal.throwIfAborted();
          if (event.type === "error") {
            dispatch({ type: "fail", code: event.code });
            return;
          }
          dispatch(event);
          if (event.type === "done") return;
        }
        if (session.requestId !== requestId) return;
        signal.throwIfAborted();
        dispatch({ type: "fail", code: "stream_interrupted" });
      } catch (error) {
        if (session.requestId !== requestId) return;
        if (signal.aborted) {
          if (signal.reason === TIMEOUT) dispatch({ type: "fail", code: "timeout" });
        } else {
          dispatch({
            type: "fail",
            code: error instanceof ExplanationRequestError ? error.code : "network",
          });
        }
      } finally {
        clearTimeout(timer);
        if (session.controller === controller) session.controller = null;
      }
    }

    void read();
  }

  function cancel() {
    const session = ref.current;
    const controller = session.controller;
    if (!controller) return;
    // R4·R5: 이전 요청의 정리가 끝나기 전에도 새 요청을 시작할 수 있다.
    session.controller = null;
    session.requestId++;
    controller.abort(USER_CANCEL);
    dispatch({ type: "cancel" });
  }

  return { state, start, cancel };
}
