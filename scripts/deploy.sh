#!/usr/bin/env bash
# Deploys Sentra across Unichain Sepolia (origin), Reactive Lasna (monitor) and Base Sepolia (vault),
# wires them together, and writes deployments/testnet.json plus web/.env.deployment.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/contracts"
[ -f .env ] || { echo "contracts/.env missing (copy contracts/.env.example)"; exit 1; }
set -a; source .env; set +a
: "${PRIVATE_KEY:?}" "${UNICHAIN_SEPOLIA_RPC:?}" "${REACTIVE_LASNA_RPC:?}" "${BASE_SEPOLIA_RPC:?}" "${BASE_SEPOLIA_CALLBACK_PROXY:?}"
MONITOR_FUNDING="${MONITOR_FUNDING:-2ether}"
VAULT_FUNDING="${VAULT_FUNDING:-0.02ether}"
PUBLIC_DEMO_COOLDOWN="${PUBLIC_DEMO_COOLDOWN:-120}"

ORIGIN_CHAIN_ID=1301
REACTIVE_CHAIN_ID=5318007
DEST_CHAIN_ID=84532

for rpc_var in UNICHAIN_SEPOLIA_RPC:$ORIGIN_CHAIN_ID REACTIVE_LASNA_RPC:$REACTIVE_CHAIN_ID BASE_SEPOLIA_RPC:$DEST_CHAIN_ID; do
  var="${rpc_var%%:*}"; want="${rpc_var##*:}"
  got="$(cast chain-id --rpc-url "${!var}")"
  [ "$got" = "$want" ] || { echo "$var points at chain $got, expected $want"; exit 1; }
done

forge build

# Public RPCs sit behind load balancers whose nodes can lag, so a freshly fetched nonce may be stale.
# Track each chain's nonce locally instead: read it once, then count up.
NONCE_DIR="$(mktemp -d)"; trap 'rm -rf "$NONCE_DIR"' EXIT
DEPLOYER="$(cast wallet address --private-key "$PRIVATE_KEY")"
next_nonce() { # rpc -> next nonce for the deployer on that chain
  local f="$NONCE_DIR/$(printf '%s' "$1" | cksum | cut -d' ' -f1)" n
  if [ -f "$f" ]; then n="$(cat "$f")"; else n="$(cast nonce --block pending --rpc-url "$1" "$DEPLOYER")"; fi
  echo $((n + 1)) > "$f"; echo "$n"
}

create() { # rpc, contract, value, args...
  local rpc="$1" contract="$2" value="$3"; shift 3
  local extra=()
  [ "$value" != "0" ] && extra+=(--value "$value")
  if [ $# -gt 0 ]; then extra+=(--constructor-args "$@"); fi
  forge create --broadcast --json --rpc-url "$rpc" --private-key "$PRIVATE_KEY" --nonce "$(next_nonce "$rpc")" "$contract" "${extra[@]}"
}
field() { # reads forge/cast --json output and prints one field, tolerating key-style changes between Foundry versions
  python3 -c '
import json, re, sys
want = sys.argv[1]
raw = sys.stdin.read()
variants = {want, re.sub(r"(?<!^)(?=[A-Z])", "_", want).lower()}
if want == "transactionHash": variants |= {"tx_hash", "txHash", "hash"}
if want == "deployedTo": variants |= {"deployed_to", "contractAddress", "contract_address", "address"}
def find(o):
    if isinstance(o, dict):
        for k in variants:
            if k in o and isinstance(o[k], str): return o[k]
        for v in o.values():
            r = find(v)
            if r: return r
    if isinstance(o, list):
        for v in o:
            r = find(v)
            if r: return r
docs = []
try: docs.append(json.loads(raw))
except ValueError:
    for line in raw.splitlines():
        line = line.strip()
        if line.startswith("{"):
            try: docs.append(json.loads(line))
            except ValueError: pass
for d in reversed(docs):
    r = find(d)
    if r: print(r); sys.exit(0)
sys.stderr.write("could not find %s in output:\n%s\n" % (want, raw[:2000]))
sys.exit(1)
' "$1"
}
send() { cast send --json --rpc-url "$1" --private-key "$PRIVATE_KEY" --nonce "$(next_nonce "$1")" "${@:2}" | field transactionHash; }
block_of() { # retries because a lagging RPC node may not have the receipt yet
  local i
  for i in 1 2 3 4 5 6 7 8 9 10; do
    cast receipt --rpc-url "$1" "$2" blockNumber 2>/dev/null && return 0
    sleep 3
  done
  echo "receipt for $2 not found" >&2; return 1
}

echo "1/4 Unichain Sepolia: MockRiskProtocol"
out="$(create "$UNICHAIN_SEPOLIA_RPC" src/MockRiskProtocol.sol:MockRiskProtocol 0)"
PROTOCOL="$(echo "$out" | field deployedTo)"; PROTOCOL_TX="$(echo "$out" | field transactionHash)"
PROTOCOL_BLOCK="$(block_of "$UNICHAIN_SEPOLIA_RPC" "$PROTOCOL_TX")"
for p in "harbor-lend:Harbor Lend" "meridian-swap:Meridian Swap" "northwind-staking:Northwind Staking"; do
  slug="${p%%:*}"; name="${p#*:}"
  send "$UNICHAIN_SEPOLIA_RPC" "$PROTOCOL" "listProtocol(bytes32,string)" "$(cast keccak "$slug")" "$name" >/dev/null
done
# A listing transaction can be dropped by a lagging public RPC without an error (this happened to harbor-lend on
# the first testnet deployment), so check every listing on chain and retry any that are missing.
for p in "harbor-lend:Harbor Lend" "meridian-swap:Meridian Swap" "northwind-staking:Northwind Staking"; do
  slug="${p%%:*}"; name="${p#*:}"; id="$(cast keccak "$slug")"
  for attempt in 1 2 3; do
    status="$(cast call --rpc-url "$UNICHAIN_SEPOLIA_RPC" "$PROTOCOL" "getProtocol(bytes32)((string,uint8,uint64,uint256,uint8))" "$id" | python3 -c 'import sys,re; print(re.findall(r"\b(\d+)\b", sys.stdin.read().split(",",1)[1])[0])')"
    [ "$status" != "0" ] && break
    if [ "$attempt" = 3 ]; then echo "Could not list $slug" >&2; exit 1; fi
    echo "  $slug is not listed yet; sending listProtocol again"
    sleep 5
    send "$UNICHAIN_SEPOLIA_RPC" "$PROTOCOL" "listProtocol(bytes32,string)" "$id" "$name" >/dev/null || true
    sleep 5
  done
done
if [ "$PUBLIC_DEMO_COOLDOWN" != "0" ]; then
  send "$UNICHAIN_SEPOLIA_RPC" "$PROTOCOL" "setPublicDemo(bool,uint256)" true "$PUBLIC_DEMO_COOLDOWN" >/dev/null
fi

echo "2/4 Reactive Lasna: SentraMonitor"
out="$(create "$REACTIVE_LASNA_RPC" src/SentraMonitor.sol:SentraMonitor "$MONITOR_FUNDING" $ORIGIN_CHAIN_ID "$PROTOCOL" $DEST_CHAIN_ID)"
MONITOR="$(echo "$out" | field deployedTo)"; MONITOR_TX="$(echo "$out" | field transactionHash)"

echo "3/4 Base Sepolia: test tokens and SentraVault"
out="$(create "$BASE_SEPOLIA_RPC" src/SentraTestToken.sol:SentraTestToken 0 "Sentra Test Dollar" tUSD 6 1000000000)"
TUSD="$(echo "$out" | field deployedTo)"
out="$(create "$BASE_SEPOLIA_RPC" src/SentraTestToken.sol:SentraTestToken 0 "Sentra Test Ether" tETH 18 1000000000000000000)"
TETH="$(echo "$out" | field deployedTo)"
out="$(create "$BASE_SEPOLIA_RPC" src/SentraVault.sol:SentraVault "$VAULT_FUNDING" "$BASE_SEPOLIA_CALLBACK_PROXY" "$MONITOR" $ORIGIN_CHAIN_ID "$PROTOCOL")"
VAULT="$(echo "$out" | field deployedTo)"; VAULT_TX="$(echo "$out" | field transactionHash)"
VAULT_BLOCK="$(block_of "$BASE_SEPOLIA_RPC" "$VAULT_TX")"
send "$BASE_SEPOLIA_RPC" "$VAULT" "configureToken(address,bool,uint256)" "$TUSD" true 0 >/dev/null
send "$BASE_SEPOLIA_RPC" "$VAULT" "configureToken(address,bool,uint256)" "$TETH" true 0 >/dev/null

echo "4/4 Reactive Lasna: connect monitor to vault"
SETVAULT_TX="$(send "$REACTIVE_LASNA_RPC" "$MONITOR" "setVault(address)" "$VAULT")"

mkdir -p "$ROOT/deployments"
cat > "$ROOT/deployments/testnet.json" <<JSON
{
  "deployedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "unichainSepolia": { "chainId": $ORIGIN_CHAIN_ID, "mockRiskProtocol": "$PROTOCOL", "deployTx": "$PROTOCOL_TX", "deployBlock": $PROTOCOL_BLOCK },
  "reactiveLasna": { "chainId": $REACTIVE_CHAIN_ID, "sentraMonitor": "$MONITOR", "deployTx": "$MONITOR_TX", "setVaultTx": "$SETVAULT_TX" },
  "baseSepolia": { "chainId": $DEST_CHAIN_ID, "sentraVault": "$VAULT", "deployTx": "$VAULT_TX", "deployBlock": $VAULT_BLOCK, "tUSD": "$TUSD", "tETH": "$TETH", "callbackProxy": "$BASE_SEPOLIA_CALLBACK_PROXY" }
}
JSON

cat > "$ROOT/web/.env.deployment" <<ENV
NEXT_PUBLIC_PROTOCOL_ADDRESS=$PROTOCOL
NEXT_PUBLIC_PROTOCOL_DEPLOY_BLOCK=$PROTOCOL_BLOCK
NEXT_PUBLIC_MONITOR_ADDRESS=$MONITOR
NEXT_PUBLIC_VAULT_ADDRESS=$VAULT
NEXT_PUBLIC_VAULT_DEPLOY_BLOCK=$VAULT_BLOCK
NEXT_PUBLIC_TUSD_ADDRESS=$TUSD
NEXT_PUBLIC_TETH_ADDRESS=$TETH
ENV

cat > "$ROOT/web/src/config/deployment.json" <<JSON
{
  "protocol": "$PROTOCOL",
  "protocolDeployBlock": "$PROTOCOL_BLOCK",
  "monitor": "$MONITOR",
  "vault": "$VAULT",
  "vaultDeployBlock": "$VAULT_BLOCK",
  "tUSD": "$TUSD",
  "tETH": "$TETH"
}
JSON

echo
echo "Deployed. Addresses written to deployments/testnet.json, web/src/config/deployment.json and web/.env.deployment"
cat "$ROOT/deployments/testnet.json"
