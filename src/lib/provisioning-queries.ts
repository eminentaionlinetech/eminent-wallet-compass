import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { useApp } from "./app-context";
import { useAuth } from "./auth";
import { useKyc } from "./kyc-queries";
import { secondsUntil } from "./provisioning";
import { provisioningQueryOptions, virtualAccountQueryOptions } from "./virtual-account";
import { syncAccountProvisioning } from "./wallet-accounts.functions";

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/**
 * The user's bank account number and its automatic provisioning job for the current mode.
 * Polls while a job runs and asks the server to finish it once it's due — there's no button.
 */
export function useAccountProvisioning() {
  const { mode } = useApp();
  const { user } = useAuth();
  const { tier, isPending: kycPending } = useKyc();
  const queryClient = useQueryClient();
  const sync = useServerFn(syncAccountProvisioning);
  const uid = user?.id ?? "";

  const accountQuery = useQuery({ ...virtualAccountQueryOptions(uid, mode), enabled: !!user });
  const jobQuery = useQuery({
    ...provisioningQueryOptions(uid, mode),
    enabled: !!user,
    refetchInterval: (q) => (q.state.data?.status === "provisioning" ? 5000 : false),
  });
  const job = jobQuery.data ?? null;
  const running = job?.status === "provisioning";
  const now = useNow(running);
  const secondsLeft = job ? secondsUntil(job.readyAt, now) : 0;

  const eligible = mode === "test" && !kycPending && tier >= 1 && accountQuery.isSuccess && !accountQuery.data && jobQuery.isSuccess;
  const [attempt, setAttempt] = useState(0);
  const syncKey = !eligible ? null : !job ? `start:${attempt}` : running && secondsLeft === 0 ? `due:${job.readyAt}:${attempt}` : null;
  const lastKey = useRef<string | null>(null);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["account-provisioning"] }),
      queryClient.invalidateQueries({ queryKey: ["virtual-account"] }),
    ]);
  }

  useEffect(() => {
    if (!syncKey || lastKey.current === syncKey) return;
    lastKey.current = syncKey;
    let retry: ReturnType<typeof setTimeout> | undefined;
    sync({ data: { environment: mode } })
      .then((res) => {
        if (res.outcome === "error") retry = setTimeout(() => setAttempt((a) => a + 1), 5000);
        return refresh();
      })
      .catch(() => {
        retry = setTimeout(() => setAttempt((a) => a + 1), 5000);
      });
    return () => clearTimeout(retry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey]);

  // A job finished (here or in another tab): load the new account number.
  useEffect(() => {
    if (job?.status === "completed" && accountQuery.isSuccess && !accountQuery.data) {
      void queryClient.invalidateQueries({ queryKey: ["virtual-account"] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.status]);

  return {
    account: accountQuery.data ?? null,
    job,
    running,
    secondsLeft,
    now,
    isPending: (accountQuery.isPending || jobQuery.isPending) && !!user,
    isFetching: jobQuery.isFetching,
    refresh,
  };
}
