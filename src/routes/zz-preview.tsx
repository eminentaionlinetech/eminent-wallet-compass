import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { Route as DashRoute } from "./_authenticated/_onboarded/index";

export const Route = createFileRoute("/zz-preview")({
  component: Preview,
});

function Preview() {
  const qc = useQueryClient();
  qc.setQueryData(["wallet-balances", "", "test"], [
    { currency: "USD", available_minor: 1250075, pending_minor: 20000, total_received_minor: 3400000, total_sent_minor: 2149925 },
  ]);
  const C = DashRoute.options.component!;
  return <C />;
}
