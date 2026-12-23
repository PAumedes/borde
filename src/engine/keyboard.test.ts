import { describe, expect, it } from "vitest";
import { resolveWorkspaceKeyCommand } from "./keyboard";

describe("workspace keyboard shortcut resolver", () => {
  it("resolves undo and redo modifier shortcuts", () => {
    expect(
      resolveWorkspaceKeyCommand(
        { key: "z", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        1
      )
    ).toEqual({ type: "undo" });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "Z", ctrlKey: false, metaKey: true, shiftKey: true, altKey: false },
        1
      )
    ).toEqual({ type: "redo" });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "y", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        1
      )
    ).toEqual({ type: "redo" });
  });

  it("resolves arrow key pan nudges with Shift boost", () => {
    expect(
      resolveWorkspaceKeyCommand(
        { key: "ArrowRight", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        1
      )
    ).toEqual({ type: "nudge-pan", dx: 0.04, dy: 0 });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "ArrowUp", ctrlKey: false, metaKey: false, shiftKey: true, altKey: false },
        1
      )
    ).toEqual({ type: "nudge-pan", dx: 0, dy: -0.12 });
  });

  it("resolves zoom (+/-), pane reset (0), and active pane selection (1..3)", () => {
    expect(
      resolveWorkspaceKeyCommand(
        { key: "+", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        2
      )
    ).toEqual({ type: "nudge-zoom", delta: 0.1 });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "-", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        2
      )
    ).toEqual({ type: "nudge-zoom", delta: -0.1 });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "0", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        2
      )
    ).toEqual({ type: "reset-pane" });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "2", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        3
      )
    ).toEqual({ type: "select-pane", paneIndex: 1 });

    // Out-of-range pane index returns null
    expect(
      resolveWorkspaceKeyCommand(
        { key: "3", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        2
      )
    ).toBeNull();

    expect(
      resolveWorkspaceKeyCommand(
        { key: "4", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        4
      )
    ).toEqual({ type: "select-pane", paneIndex: 3 });

    expect(
      resolveWorkspaceKeyCommand(
        { key: "4", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        3
      )
    ).toBeNull();
  });
});
