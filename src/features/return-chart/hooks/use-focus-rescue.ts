import { useEffect, useRef, type RefObject } from "react";

export function useFocusRescue(ref: RefObject<HTMLElement | null>, isEnabled: boolean): void {
  const initial = useRef({ ref, isEnabled });
  useEffect(() => {
    const { ref, isEnabled } = initial.current;
    if (isEnabled && (!document.activeElement || document.activeElement === document.body)) {
      ref.current?.focus();
    }
  }, []);
}
