import type { KeyboardEvent } from "react";

export function focusNextField(event: KeyboardEvent<HTMLFormElement>) {
  const input = event.target;
  if (
    event.key !== "Enter" ||
    event.nativeEvent.isComposing ||
    event.defaultPrevented ||
    !(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)
  )
    return;

  event.preventDefault();
  if (event.repeat) return;

  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "input:enabled:not([type=hidden]), select:enabled, textarea:enabled, button:enabled:not([type=button])",
    ),
  );
  const index = controls.indexOf(input);
  if (index >= 0) controls[index + 1]?.focus();
}
