import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { GlobalContextProviders } from "./components/_globalContextProviders";
import { LoadingScreen } from "./components/LoadingScreen";
import TitlePage from "./pages/_index";
import "@fontsource/bangers/latin-400.css";
import "@fontsource/inter-tight/latin-400.css";
import "@fontsource/inter-tight/latin-500.css";
import "@fontsource/inter-tight/latin-600.css";
import "@fontsource/inter-tight/latin-700.css";
import "@fontsource/inter-tight/latin-800.css";
import "@fontsource/unbounded/latin-700.css";
import "@fontsource/unbounded/latin-800.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./base.css";
import { applyPrefs } from "./helpers/prefs";

applyPrefs();

const FloatsIdPage = lazy(() => import("./pages/floats-id"));
const LooksPage = lazy(() => import("./pages/looks"));
const ProloguePage = lazy(() => import("./pages/prologue"));
const GamePage = lazy(() => import("./pages/game"));

// Vite's BASE_URL ends with "/"; the router wants it without.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || undefined;

// Offline play: the service worker only runs in production builds, so dev reloads are never stale.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <GlobalContextProviders>
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
            <Route path="/" element={<TitlePage />} />
            <Route path="/floats-id" element={<FloatsIdPage />} />
            <Route path="/looks" element={<LooksPage />} />
            <Route path="/prologue" element={<ProloguePage />} />
            <Route path="/game" element={<GamePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </GlobalContextProviders>
    </BrowserRouter>
  </StrictMode>,
);
