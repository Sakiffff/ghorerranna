import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type LedgerEntry = {
  id: string;
  type: "credit" | "debit";
  amount: number;
  category: string;
  memo: string | null;
  status: string;
  created_at: string;
  order_id: string | null;
};

export type WalletState = {
  walletId: string | null;
  balance: number; // confirmed balance from ledger
  earned: number; // sum of all credits
  withdrawn: number; // sum of withdrawal debits (paid)
  entries: LedgerEntry[];
  loading: boolean;
  reload: () => Promise<void>;
};

/**
 * Reads a chef/rider wallet from the immutable `wallet_ledger`.
 * Balance = SUM(credits) - SUM(debits) for confirmed entries.
 */
export function useWalletLedger(
  ownerType: "chef" | "rider",
  ownerId: string | undefined,
): WalletState {
  const [walletId, setWalletId] = useState<string | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    if (!ownerId) {
      setLoading(false);
      return;
    }
    const { data: w } = await supabase
      .from("wallets")
      .select("id")
      .eq("owner_type", ownerType)
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (!w) {
      setWalletId(null);
      setEntries([]);
      setLoading(false);
      return;
    }
    setWalletId(w.id);
    const { data: rows } = await supabase
      .from("wallet_ledger")
      .select("id,type,amount,category,memo,status,created_at,order_id")
      .eq("wallet_id", w.id)
      .order("created_at", { ascending: false })
      .limit(200);
    setEntries((rows ?? []) as LedgerEntry[]);
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    reload();
    if (!ownerId) return;
    const ch = supabase
      .channel(`wallet-${ownerType}-${ownerId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wallet_ledger" },
        () => reload(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerType, ownerId]);

  const confirmed = entries.filter((e) => e.status === "confirmed");
  const earned = confirmed.filter((e) => e.type === "credit").reduce((s, e) => s + e.amount, 0);
  const withdrawn = confirmed
    .filter((e) => e.type === "debit" && e.category === "withdrawal")
    .reduce((s, e) => s + e.amount, 0);
  const balance = confirmed.reduce(
    (s, e) => s + (e.type === "credit" ? e.amount : -e.amount),
    0,
  );

  return { walletId, balance, earned, withdrawn, entries, loading, reload };
}
