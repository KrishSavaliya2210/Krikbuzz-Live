import { useEffect, useRef } from "react";

// For lists that grow at the bottom (like chat): scrolls down whenever `count` changes.
export function useScrollToBottom<T extends HTMLElement>(count: number) {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [count]);
  return ref;
}
