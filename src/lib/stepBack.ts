import { useIsFocused } from "expo-router";
import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

/**
 * Screens made of steps (checkout, the guest choice) take Back one step at a time. Each registers a handler that
 * returns true when it moved a step back, and false when Back should leave the screen. Both the Android Back button
 * and the header's Back arrow ask the newest handler first.
 */
type Handler = () => boolean;
const stack: Handler[] = [];

/** Header Back: true when a screen took a step back instead. */
export function runStepBack(): boolean {
  const h = stack[stack.length - 1];
  return h ? h() : false;
}

export function useStepBack(handler: Handler): void {
  const latest = useRef(handler);
  latest.current = handler;
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const h: Handler = () => latest.current();
    stack.push(h);
    const sub = BackHandler.addEventListener("hardwareBackPress", h);
    return () => {
      const i = stack.lastIndexOf(h);
      if (i >= 0) stack.splice(i, 1);
      sub.remove();
    };
  }, [focused]);
}
