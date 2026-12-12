import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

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
  const [error, setError] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    import("../lib/pwa").then(({ setupOffline }) => setupOffline()).catch(() => {});
    import("../game/game").then(({ Game }) => {
      const cv = ref.current;
      if (!cv || cancelled) return;
      const g = new Game(cv);
      g.start();
      stop = () => g.stop();
    }).catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
      if (stop) stop();
    };
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, background: "#05010c", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {error && <div role="alert" style={{ color: "white", position: "absolute", textAlign: "center" }}>Não foi possível abrir o jogo. <button onClick={() => window.location.reload()}>Tentar novamente</button></div>}
      <canvas aria-label="ARCADE FIGHTERS" role="img" data-testid="game-canvas" ref={ref} width={1920} height={1080} style={{ width: "100%", height: "auto", maxWidth: "177.78vh", maxHeight: "100vh", aspectRatio: "16 / 9" }} />
    </div>
  );
}
