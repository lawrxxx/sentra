# Deployments

`scripts/deploy.sh` writes `testnet.json` here with every contract address, deployment transaction and
deployment block. Commit that file after a testnet deployment so the addresses are documented and verifiable.

## Current testnet deployment (2026-12-04)

| Network | Contract | Address |
| --- | --- | --- |
| Unichain Sepolia (1301) | MockRiskProtocol | [`0x288278947B20913BB14206553144D092A839D715`](https://sepolia.uniscan.xyz/address/0x288278947B20913BB14206553144D092A839D715) |
| Reactive Lasna (5318007) | SentraMonitor | [`0x0Dad8d02b0adE468b882793ab05DE7C5C07DafEc`](https://lasna.reactscan.net/address/0x0Dad8d02b0adE468b882793ab05DE7C5C07DafEc) |
| Base Sepolia (84532) | SentraVault | [`0x5c1a3191Df47f1FE633ae2A53b6D0b63a54Bb4D9`](https://sepolia.basescan.org/address/0x5c1a3191Df47f1FE633ae2A53b6D0b63a54Bb4D9) |
| Base Sepolia (84532) | tUSD | [`0x8d4E312Afe2c1dd059794478AF68F80eD5901b8D`](https://sepolia.basescan.org/address/0x8d4E312Afe2c1dd059794478AF68F80eD5901b8D) |
| Base Sepolia (84532) | tETH | [`0x918a831e38982D07a8B8A387bFf1e269d84a559F`](https://sepolia.basescan.org/address/0x918a831e38982D07a8B8A387bFf1e269d84a559F) |

Deployment transactions and blocks are in [`testnet.json`](testnet.json). The web app reads these addresses from
`web/src/config/deployment.json`.
