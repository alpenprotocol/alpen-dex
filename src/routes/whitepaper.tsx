import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import App from "@/alpen/App";

export const Route = createFileRoute("/whitepaper")({
  head: () => ({
    meta: [
      { title: "Whitepaper · Alpen" },
      { name: "description", content: "Alpen utility protocol: tiered fees, rebate, buyback, and treasury split." },
    ],
  }),
  component: Whitepaper,
});

function Whitepaper() {
  useEffect(() => {
    if (window.location.hash !== "#whitepaper") {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#whitepaper`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }, []);
  return <App />;
}
