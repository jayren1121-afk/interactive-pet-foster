import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

if (new URLSearchParams(window.location.search).get("widget") === "1") {
  document.documentElement.classList.add("desktop-pet");
  document.body.classList.add("desktop-pet");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
