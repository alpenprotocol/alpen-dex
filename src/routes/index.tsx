import { createFileRoute } from "@tanstack/react-router";
import App from "@/alpen/App";

export const Route = createFileRoute("/")({
  component: App,
});

