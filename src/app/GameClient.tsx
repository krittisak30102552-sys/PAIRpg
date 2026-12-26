"use client";
import { useEffect } from "react";

let started = false;

export default function GameClient() {
  useEffect(() => {
    if (started) return;
    started = true;
    void import("@/game/game").then(({ startGame }) => startGame(document.getElementById("root") as HTMLElement));
  }, []);
  return <div id="root" />;
}
