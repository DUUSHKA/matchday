import React from "react";
import ReactDOM from "react-dom/client";
import MatchdayBets from "./MatchdayBets.jsx";
import { makeBackend } from "./backend.js";

// Wire the app to the server that delivered it. Default "/" = same origin, which
// is exactly the self-host setup (server.mjs serves this app AND the API).
// Set VITE_API_URL only if your API lives on a different origin.
const API_URL = import.meta.env.VITE_API_URL || "/";
window.__MATCHDAY_BACKEND__ = makeBackend(API_URL);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <MatchdayBets />
  </React.StrictMode>
);
