/** Android's back button closes the top-most panel instead of leaving the app. */
import { useEffect, useRef } from 'react';

const stack: { run: () => void }[] = [];

export const goBack = () => {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.run();
  return true;
};

export function useBack(handler: () => void, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const entry = { run: () => ref.current() };
    stack.push(entry);
    return () => {
      stack.splice(stack.indexOf(entry), 1);
    };
  }, [active]);
}
