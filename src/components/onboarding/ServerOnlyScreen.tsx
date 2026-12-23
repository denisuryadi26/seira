import { useEffect, useRef } from "react";
import { showWelcome } from "@/lib/onboarding";
import { t } from "@/lib/i18n";
import { useDesktopCapabilities, WindowDragStrip } from "@/components/DesktopCapabilities";
import { OwnServerLink } from "@/components/PlaceAddSheet";
import { WindowCaptionButtons } from "@/components/WindowCaptionButtons";
import { trapTab } from "./trap-tab";

/** The app is used only for the person's servers and none is saved yet. Main opens the server once it is saved, so the
 * screen stays until the window leaves this page. `onUseComputer` turns the mode off. */
export function ServerOnlyScreen({ onUseComputer }: { onUseComputer: () => void }) {
  const { capabilities } = useDesktopCapabilities();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => showWelcome(), []);
  useEffect(() => root.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true }), []);
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-add-title"
      tabIndex={-1}
      onKeyDown={(event) => trapTab(event, root.current)}
      data-server-only=""
      className="welcome-screen fixed inset-y-0 left-[var(--rail-beside,0px)] right-0 z-50 flex overflow-y-auto bg-app px-4 py-12 outline-none"
    >
      <div aria-hidden className="fixed left-[var(--rail-beside,0px)] right-0 top-0 h-0"><WindowDragStrip /></div>
      <div className="m-auto w-full max-w-[560px]">
        <OwnServerLink onBack={null} onConnected={() => {}} />
        <p className="px-[30px]">
          <button type="button" data-use-computer="" onClick={onUseComputer} className="rounded text-[13px] leading-[18px] text-ink-secondary transition-colors hover:text-ink">
            {t("onboarding.serverOnly.useComputer")}
          </button>
        </p>
      </div>
      <div className="fixed left-[var(--rail-beside,0px)] right-0 top-0 h-0">
        <WindowCaptionButtons visible={capabilities.windowChrome === "win-caption" && Boolean(window.ogb?.windowControls)} />
      </div>
    </div>
  );
}
