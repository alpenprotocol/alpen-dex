import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import App from "@/alpen/App";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How it works · Alpen" },
      { name: "description", content: "How the Alpen fee, rebate, and burn path works on Elysium L2." },
    ],
  }),
  component: HowItWorks,
});

function HowItWorks() {
  useEffect(() => {
    if (window.location.hash !== "#how-it-works") {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#how-it-works`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }, []);
  return <App />;
}
