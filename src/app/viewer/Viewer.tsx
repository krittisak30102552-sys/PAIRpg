"use client";
import { useEffect, useRef } from "react";

export default function Viewer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void import("@/game/pai/viewer").then(({ startViewer }) => {
      if (!gone && ref.current) stop = startViewer(ref.current);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return <div ref={ref} style={{ position: "fixed", inset: 0, background: "#808080", touchAction: "none" }} />;
}
