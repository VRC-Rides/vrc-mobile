import { createElement, type ReactElement } from "react";
import { Text, TextInput } from "react-native";

import { fonts } from "@/theme/tokens";

/**
 * Archivo for every Text/TextInput, including ones whose style sets no fontFamily.
 * Sets fontFamily ONLY, never a colour: text inside coloured buttons, badges and
 * notices must inherit or set its own colour, and a default colour would turn it dark.
 * Prepended to the style array, so any style a component passes still wins.
 */
export function applyDefaultFont(): void {
  const text = Text as unknown as { render?: (...args: unknown[]) => ReactElement };
  const original = text.render;
  if (original) {
    text.render = function render(this: unknown, ...args: unknown[]): ReactElement {
      const el = original.apply(this, args);
      return createElement(el.type, {
        ...(el.props as object),
        style: [{ fontFamily: fonts.regular }, (el.props as { style?: unknown }).style],
        ref: (el as unknown as { ref?: unknown }).ref,
      } as never);
    };
  }
  const input = TextInput as unknown as { defaultProps?: { style?: unknown } };
  input.defaultProps = { ...(input.defaultProps ?? {}), style: { fontFamily: fonts.regular } };
}
