import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { profileQueryOptions } from "@/lib/profile";

/** Wallet pages require a finished account setup; otherwise send people to /setup. */
export const Route = createFileRoute("/_authenticated/_onboarded")({
  beforeLoad: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(profileQueryOptions(context.user.id));
    if (!profile?.setup_completed_at) {
      throw redirect({ to: "/setup" });
    }
  },
  component: () => <Outlet />,
});
