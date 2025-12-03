import { Buffer } from "buffer";

// Polyfill Buffer for Solana wallet adapter compatibility
if (typeof window !== "undefined") {
  window.Buffer = Buffer;
}

import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
