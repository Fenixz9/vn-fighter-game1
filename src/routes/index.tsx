import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ARCADE FIGHTERS" },
      { name: "description", content: "Jogo de luta 2D arcade com versus, CPU, treino e controle pelo celular." },
      { property: "og:title", content: "ARCADE FIGHTERS" },
      { property: "og:description", content: "Jogo de luta 2D arcade com versus, CPU, treino e controle pelo celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Russo+One&family=Rajdhani:wght@600&display=swap" }],
  }),
  component: Index,
});

function Index() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    void import("../game/game").then(({ Game }) => {
      const cv = ref.current;
      if (!cv || cancelled) return;
      const g = new Game(cv);
      g.start();
      stop = () => g.stop();
    });
    return () => {
      cancelled = true;
      if (stop) stop();
    };
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, background: "#05010c", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <canvas ref={ref} width={1920} height={1080} style={{ width: "min(100vw, 177.78vh)", height: "min(56.25vw, 100vh)" }} />
    </div>
  );
}
