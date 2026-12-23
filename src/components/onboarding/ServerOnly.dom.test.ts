// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_ONBOARDING, LOCAL_VIEWER } from "@/lib/onboarding";
import { setLocale } from "@/lib/i18n";

const store = vi.hoisted(() => ({ state: {} as Record<string, unknown>, dispatch: vi.fn(), api: vi.fn(async () => ({})) }));
vi.mock("@/state/store", () => ({ api: store.api, useStore: () => ({ state: store.state, dispatch: store.dispatch }) }));
vi.mock("./WelcomeFlow", () => ({
  WelcomeFlow: ({ onServerOnly }: { onServerOnly?: () => void }) => createElement("div", { "data-welcome": "meet" },
    onServerOnly && createElement("button", { "data-server-only-choice": "", onClick: onServerOnly })),
}));
import { WelcomeGate } from "./WelcomeGate";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root | null = null;
let main: { on: boolean; available: boolean };
const add = vi.fn(async () => ({ outcome: "connected" }));
const remoteOnly = {
  state: vi.fn(async () => main),
  set: vi.fn(async (on: boolean) => (main = { ...main, on })),
  connectFirst: vi.fn(async () => (main = { ...main, on: true })),
};

beforeEach(() => {
  setLocale("en");
  vi.clearAllMocks();
  main = { on: false, available: false };
  store.state = { config: { onboarding: EMPTY_ONBOARDING }, welcomeOpen: false, appSettingsOpen: false, appSettingsSection: "general", bots: [] };
  Object.assign(window, { ogb: { remoteClient: { active: false }, remoteOnly, workspaces: { add } } });
  host = document.createElement("div");
  document.body.append(host);
});
afterEach(async () => { await act(async () => root?.unmount()); root = null; host.remove(); delete (window as { ogb?: unknown }).ogb; });

async function mount(viewer = LOCAL_VIEWER) {
  root = createRoot(host);
  await act(async () => root!.render(createElement(WelcomeGate, { viewer })));
}
const find = <T extends HTMLElement = HTMLElement>(selector: string) => host.querySelector<T>(selector);
const press = (selector: string) => act(async () => { find(selector)!.click(); });
const welcome = () => find("[data-welcome]");
const connect = () => find("[data-server-only]");

describe("the first run on a desktop", () => {
  it("keeps the welcome for a person who uses This computer", async () => {
    await mount();
    expect(welcome()).not.toBeNull();
    expect(connect()).toBeNull();
    expect(remoteOnly.connectFirst).not.toHaveBeenCalled();
    expect(remoteOnly.set).not.toHaveBeenCalled();
  });

  it("asks for a server after the server-only choice, and connects to it", async () => {
    await mount();
    await press("[data-server-only-choice]");
    expect(remoteOnly.connectFirst).toHaveBeenCalledTimes(1);
    expect(welcome()).toBeNull();
    expect(connect()?.textContent).toContain("Paste the link the server printed");
    const address = find<HTMLInputElement>("[data-own-server-link]")!;
    expect(document.activeElement).toBe(address);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(address, "https://bots.example.test");
      address.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await press("[data-own-server-connect]");
    expect(add).toHaveBeenCalledWith("link", "https://bots.example.test", "");
    expect(welcome(), "main moves the window; the welcome never shows in between").toBeNull();
  });

  it("goes back to the welcome with Use This computer instead", async () => {
    await mount();
    await press("[data-server-only-choice]");
    await press("[data-use-computer]");
    expect(remoteOnly.set).toHaveBeenCalledWith(false);
    expect(connect()).toBeNull();
    expect(welcome()).not.toBeNull();
  });
});

describe("a launch with the mode on", () => {
  it("shows the connect screen while no server is saved, also after the welcome was finished", async () => {
    main = { on: true, available: false };
    store.state = { ...store.state, config: { onboarding: { ...EMPTY_ONBOARDING, completedAt: "2026-12-01T00:00:00.000Z" } } };
    await mount();
    expect(connect()).not.toBeNull();
  });

  it("leaves This computer's page alone once a server is saved", async () => {
    main = { on: true, available: true };
    await mount();
    expect(connect()).toBeNull();
  });
});

describe("where the choice is not offered", () => {
  it("is absent on an app without it, and in a replay", async () => {
    Object.assign(window, { ogb: { remoteClient: { active: false }, remoteOnly: { state: remoteOnly.state, set: remoteOnly.set } } });
    await mount();
    expect(welcome()).not.toBeNull();
    expect(find("[data-server-only-choice]")).toBeNull();
    await act(async () => root?.unmount());
    Object.assign(window, { ogb: { remoteClient: { active: false }, remoteOnly } });
    store.state = { ...store.state, welcomeOpen: true, config: { onboarding: { ...EMPTY_ONBOARDING, completedAt: "2026-12-01T00:00:00.000Z", version: 999 } } };
    await mount();
    expect(find("[data-server-only-choice]")).toBeNull();
  });

  it("is absent on a page of another server, which never reads the mode", async () => {
    Object.assign(window, { ogb: { remoteOnly } });
    await mount();
    expect(remoteOnly.state).not.toHaveBeenCalled();
    expect(find("[data-server-only-choice]")).toBeNull();
  });
});
