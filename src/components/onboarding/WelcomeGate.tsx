import { useEffect, useState } from "react";
import type { RemoteOnlyState } from "../../../electron/desktop-prefs.mjs";
import { emailGateDone } from "@/lib/analytics";
import { clearWelcomeDraft } from "@/lib/welcome-draft";
import { hostedMember, LOCAL_VIEWER, welcomeDue, welcomeViewer, type WelcomeViewer } from "@/lib/onboarding";
import { api, useStore } from "@/state/store";
import { SharedWorkspaceHint, useSharedHintOn } from "./SharedWorkspaceHint";
import { ServerOnlyScreen } from "./ServerOnlyScreen";
import { WelcomeFlow } from "./WelcomeFlow";

/**
 * Security: a remote page the desktop app loads gets a reduced but truthy window.ogb without remoteClient, and is no
 * more the owner than a browser.
 */
export function localDesktopPage(): boolean {
  return window.ogb?.remoteClient !== undefined;
}

export function useWelcomeViewer(): WelcomeViewer | null {
  const local = localDesktopPage();
  const [viewer, setViewer] = useState<WelcomeViewer | null>(local ? LOCAL_VIEWER : null);
  useEffect(() => {
    if (local) return;
    let active = true;
    void api("/api/auth/session", { timeoutMs: 10_000 })
      .then((session) => {
        if (active) setViewer(welcomeViewer(session));
      })
      .catch(() => {
        if (active) setViewer(LOCAL_VIEWER);
      });
    return () => {
      active = false;
    };
  }, [local]);
  return viewer;
}

/** Remote-only mode on this computer's own page: undefined until main answers, null where the app has no such choice. */
function useServerOnly() {
  const found = localDesktopPage() && window.ogb?.remoteClient?.active !== true ? window.ogb?.remoteOnly : undefined;
  const bridge = typeof found?.connectFirst === "function" ? found : null;
  const [mode, setMode] = useState<RemoteOnlyState | null | undefined>(bridge ? undefined : null);
  useEffect(() => {
    if (!bridge) return;
    let alive = true;
    void bridge.state().then((next) => { if (alive) setMode(next); }).catch(() => { if (alive) setMode(null); });
    return () => { alive = false; };
  }, [bridge]);
  return {
    mode,
    choose: bridge ? () => void bridge.connectFirst!().then(setMode).catch(() => {}) : undefined,
    useComputer: () => void bridge?.set(false).then(setMode).catch(() => {}),
  };
}

export function WelcomeGate({ viewer }: { viewer: WelcomeViewer | null }) {
  const { state, dispatch } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const remoteClient = window.ogb?.remoteClient?.active === true;
  const sharedHint = useSharedHintOn(viewer);
  const serverOnly = useServerOnly();
  // A welcome finished elsewhere (another window, an older version's record) leaves no draft behind to resume later.
  const finished = Boolean(viewer && state.config) && !welcomeDue(state.config, {
    remoteClient, legacyDone: emailGateDone(), hosted: viewer?.hosted, canSave: viewer?.canSave, cloudHome: viewer?.cloudHome,
  });
  useEffect(() => {
    if (finished) clearWelcomeDraft();
  }, [finished]);
  if (!viewer || serverOnly.mode === undefined) return null;
  if (serverOnly.mode?.on && !serverOnly.mode.available) return <ServerOnlyScreen onUseComputer={serverOnly.useComputer} />;
  if (hostedMember(viewer)) {
    return sharedHint ? (
      <SharedWorkspaceHint
        replay={state.welcomeOpen}
        onClose={() => {
          if (state.welcomeOpen) dispatch({ type: "toggleWelcome", open: false });
        }}
      />
    ) : null;
  }
  const due =
    !dismissed &&
    welcomeDue(state.config, {
      remoteClient,
      legacyDone: emailGateDone(),
      hosted: viewer.hosted,
      canSave: viewer.canSave,
      cloudHome: viewer.cloudHome,
    });
  if (state.appSettingsOpen && (["desktopWorkspaces", "organization"].includes(state.appSettingsSection) ||
    (state.appSettingsSection === "cloudAccount" && state.appSettingsCloudLink > 0))) return null;
  if (!state.welcomeOpen && !due) return null;
  const fallback = state.bots.find((b) => !b.hidden && b.chiefOfStaff) ?? state.bots.find((b) => !b.hidden) ?? null;
  const replay = state.welcomeOpen && !due;
  return (
    <WelcomeFlow
      replay={replay}
      hosted={viewer.hosted}
      onServerOnly={replay || viewer.hosted ? undefined : serverOnly.choose}
      onDone={(botId) => {
        setDismissed(true);
        dispatch({ type: "toggleWelcome", open: false });
        // A first run ends in the chat with the bot it chose, else its Chief; the app tour starts only from Settings.
        const target = botId ?? (replay ? null : fallback?.id);
        if (target) dispatch({ type: "select", id: target });
      }}
    />
  );
}
