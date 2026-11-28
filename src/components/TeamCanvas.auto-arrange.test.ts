// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return {
    ...original,
    api: request,
    useStore: () => ({ state: original.initialState, dispatch: vi.fn() }),
  };
});
const { TeamCanvas } = await import("./TeamCanvas");

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  request.mockReset();
  request.mockResolvedValue({ environmentId: "test-env" });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
});

describe("TeamCanvas auto arrange", () => {
  it("renders the auto-arrange button in the canvas controls toolbar", () => {
    flushSync(() => {
      root.render(
        createElement(TeamCanvas, {
          sections: [
            { key: "engineering", name: "Engineering", chiefs: [], members: [] },
            { key: "design", name: "Design", chiefs: [], members: [] },
          ],
          canManage: true,
          onMove: vi.fn(),
          onInstructions: vi.fn(),
          onEditTeam: vi.fn(),
          onDeleteTeam: vi.fn(),
          isEmpty: () => true,
        }),
      );
    });

    const button = host.querySelector<HTMLButtonElement>("button[data-canvas-auto-arrange]");
    expect(button).not.toBeNull();
    expect(button?.getAttribute("aria-label")).toBe("Auto arrange departments");
    expect(button?.getAttribute("title")).toBe("Tidy departments into an even grid");
  });

  it("updates announcement when auto-arrange is clicked", () => {
    flushSync(() => {
      root.render(
        createElement(TeamCanvas, {
          sections: [
            { key: "engineering", name: "Engineering", chiefs: [], members: [] },
            { key: "design", name: "Design", chiefs: [], members: [] },
          ],
          canManage: true,
          onMove: vi.fn(),
          onInstructions: vi.fn(),
          onEditTeam: vi.fn(),
          onDeleteTeam: vi.fn(),
          isEmpty: () => true,
        }),
      );
    });

    const button = host.querySelector<HTMLButtonElement>("button[data-canvas-auto-arrange]");
    expect(button).not.toBeNull();

    flushSync(() => {
      button?.click();
    });

    const statusLive = host.querySelector('[role="status"]');
    expect(statusLive?.textContent).toBe("Departments arranged into a grid.");
  });
});
