import { useLayoutEffect, useRef, useState, type RefObject } from "react";

export const STICK_THRESHOLD_PX = 8;

export function useStickToBottom(contentLength: number): {
  bodyRef: RefObject<HTMLDivElement | null>;
  isPinned: boolean;
  handleScroll: () => void;
  scrollToBottom: () => void;
} {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [isPinned, setIsPinned] = useState(true);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (body && isPinned) body.scrollTop = body.scrollHeight;
  }, [contentLength, isPinned]);

  function handleScroll() {
    const body = bodyRef.current;
    if (body) {
      setIsPinned(body.scrollHeight - body.scrollTop - body.clientHeight <= STICK_THRESHOLD_PX);
    }
  }

  function scrollToBottom() {
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
    setIsPinned(true);
  }

  return { bodyRef, isPinned, handleScroll, scrollToBottom };
}
