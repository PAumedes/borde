export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export type WorkspaceKeyCommand =
  | { type: "undo" }
  | { type: "redo" }
  | { type: "nudge-pan"; dx: number; dy: number }
  | { type: "nudge-zoom"; delta: number }
  | { type: "reset-pane" }
  | { type: "select-pane"; paneIndex: number };

const PAN_STEP_FINE = 0.04;
const PAN_STEP_COARSE = 0.12;
const ZOOM_STEP = 0.1;

export function isEditableKeyTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  if (el.tagName === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return type !== "range" && type !== "checkbox" && type !== "button";
  }
  return false;
}

export function resolveWorkspaceKeyCommand(
  e: KeyEventLike,
  paneCount: number
): WorkspaceKeyCommand | null {
  if (e.altKey) return null;

  const hasModifier = e.metaKey || e.ctrlKey;
  const lower = e.key.toLowerCase();

  if (hasModifier) {
    if (lower === "z" && !e.shiftKey) return { type: "undo" };
    if ((lower === "z" && e.shiftKey) || lower === "y") return { type: "redo" };
    return null;
  }

  const panStep = e.shiftKey ? PAN_STEP_COARSE : PAN_STEP_FINE;
  switch (e.key) {
    case "ArrowLeft":
      return { type: "nudge-pan", dx: -panStep, dy: 0 };
    case "ArrowRight":
      return { type: "nudge-pan", dx: panStep, dy: 0 };
    case "ArrowUp":
      return { type: "nudge-pan", dx: 0, dy: -panStep };
    case "ArrowDown":
      return { type: "nudge-pan", dx: 0, dy: panStep };
    case "+":
    case "=":
      return { type: "nudge-zoom", delta: ZOOM_STEP };
    case "-":
    case "_":
      return { type: "nudge-zoom", delta: -ZOOM_STEP };
    case "0":
      return { type: "reset-pane" };
    case "1":
    case "2":
    case "3":
    case "4": {
      const idx = Number(e.key) - 1;
      return idx < paneCount ? { type: "select-pane", paneIndex: idx } : null;
    }
    default:
      return null;
  }
}
