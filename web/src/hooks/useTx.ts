"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { Abi, Hash, TransactionReceipt } from "viem";
import { useConfig, useConnection } from "wagmi";
import { switchChain, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import type { SupportedChainId } from "@/config/chains";
import { networks } from "@/config/chains";
import { errorMessage } from "@/lib/format";

export type TxPhase = "idle" | "switching" | "confirm" | "pending" | "success" | "error";

export type TxRequest = {
  chainId: SupportedChainId;
  address: `0x${string}`;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
};

/**
 * Sends one contract transaction and reports every phase truthfully:
 * switching network, waiting for wallet confirmation, waiting for the block, success or failure.
 * Success is only reported once the receipt shows the transaction did not revert.
 */
export function useTx() {
  const config = useConfig();
  const { chainId } = useConnection();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<TxPhase>("idle");
  const [hash, setHash] = useState<Hash>();
  const [error, setError] = useState<string>();
  const [receipt, setReceipt] = useState<TransactionReceipt>();

  const run = useCallback(
    async (req: TxRequest): Promise<TransactionReceipt | undefined> => {
      setError(undefined);
      setHash(undefined);
      setReceipt(undefined);
      try {
        if (chainId !== req.chainId) {
          setPhase("switching");
          await switchChain(config, { chainId: req.chainId });
        }
        setPhase("confirm");
        const h = await writeContract(config, {
          chainId: req.chainId,
          address: req.address,
          abi: req.abi,
          functionName: req.functionName,
          args: req.args,
          value: req.value,
        } as never);
        setHash(h);
        setPhase("pending");
        const r = await waitForTransactionReceipt(config, { chainId: req.chainId, hash: h });
        setReceipt(r);
        if (r.status !== "success") {
          setPhase("error");
          setError(`The transaction was included but reverted on ${networks[req.chainId].name}. Nothing changed.`);
          return r;
        }
        setPhase("success");
        await queryClient.invalidateQueries();
        return r;
      } catch (e) {
        setPhase("error");
        setError(errorMessage(e));
        return undefined;
      }
    },
    [chainId, config, queryClient],
  );

  const reset = useCallback(() => {
    setPhase("idle");
    setError(undefined);
    setHash(undefined);
    setReceipt(undefined);
  }, []);

  return { run, reset, phase, hash, error, receipt, busy: phase === "switching" || phase === "confirm" || phase === "pending" };
}
