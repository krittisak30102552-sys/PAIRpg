"use client";
import { useEffect, useRef, useState } from "react";

let started = false;

export default function GameClient() {
  const shellRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!started) {
      started = true;
      void import("@/game/game").then(({ startGame }) =>
        startGame(document.getElementById("root") as HTMLElement)
      );
    }

    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === shellRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    const onSettingsFullscreen = () => { void toggleFullscreen(); };
    window.addEventListener("pai-toggle-fullscreen", onSettingsFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      window.removeEventListener("pai-toggle-fullscreen", onSettingsFullscreen);
    };
  }, []);

  const toggleFullscreen = async () => {
    const shell = shellRef.current;
    if (!shell) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (shell.requestFullscreen) {
        await shell.requestFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen request failed:", error);
    }
  };

  return (
    <div
      ref={shellRef}
      id="game-shell"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: "#050509",
      }}
    >
      <div id="root" style={{ width: "100%", height: "100%" }} />
      <button
        type="button"
        onClick={toggleFullscreen}
        aria-label={isFullscreen ? "ออกจากเต็มจอ" : "เข้าเต็มจอ"}
        title={isFullscreen ? "ออกจากเต็มจอ" : "เต็มจอ"}
        style={{
          position: "absolute",
          top: "max(12px, env(safe-area-inset-top))",
          right: "max(12px, env(safe-area-inset-right))",
          zIndex: 10000,
          width: 42,
          height: 42,
          border: "1px solid rgba(255,255,255,.28)",
          borderRadius: 12,
          background: "rgba(12,12,20,.72)",
          color: "#fff",
          fontSize: 24,
          lineHeight: 1,
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
          touchAction: "manipulation",
          WebkitTapHighlightColor: "transparent",
        }}
      >
        {isFullscreen ? "⤢" : "⛶"}
      </button>
    </div>
  );
}
