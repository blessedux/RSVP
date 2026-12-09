import React from "react";
import ReactDOM from "react-dom/client";
import { PrompterStrip } from "./teleprompter/Strip";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <PrompterStrip />
  </React.StrictMode>,
);
