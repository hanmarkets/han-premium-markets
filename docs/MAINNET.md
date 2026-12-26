# Solana mainnet evidence

Finalized account snapshot at slot 486300430. The [settlement program](https://explorer.solana.com/address/A7iECszR9t73CSW9cYzx2SmXeAB89KRxTQ3EZub5EBpm) is executable and owns the seven data accounts below.

| Market | Account | Round expiry (UTC) |
| --- | --- | --- |
| SOL/BTC | [Solana Explorer](https://explorer.solana.com/address/3djXWXfd2KizHiEVmKNwQ8bhR6MVSvvBeY4N7Y5AAeX4) | 2027-01-01T16:00:00.000Z |
| SOL/ETH | [Solana Explorer](https://explorer.solana.com/address/FUJV9yhU3z1ZbbBKq4t9XUs6AwVi9eQrLdiUTiabsZZ3) | 2027-01-01T16:00:00.000Z |
| SOL/XRP | [Solana Explorer](https://explorer.solana.com/address/eS1wrgsqvMcmdyx5ghwU8rrMk6z3mB1BYyD96BnyafL) | 2027-01-01T16:00:00.000Z |
| SOL/DOGE | [Solana Explorer](https://explorer.solana.com/address/38FbV1W5DWNEJyfdedmDBhH72J9VtWoY3sSus4ZVS25s) | 2027-01-01T16:00:00.000Z |
| DOGE/BTC | [Solana Explorer](https://explorer.solana.com/address/CNwJjuDmmoa57fYxQF73SXk5rZGtvwmMXLnzfsBds4Uq) | 2027-01-01T16:00:00.000Z |
| XRP/BTC | [Solana Explorer](https://explorer.solana.com/address/DEkjkSkvMd3Kp9jW8XDdByssHrkiLVoH7SBThSQJq9mz) | 2027-01-01T16:00:00.000Z |
| ETH/BTC | [Solana Explorer](https://explorer.solana.com/address/EHNgjDRLgBoVxK5FaDWdGoEeojp231FEZpNM6SCA8tJL) | 2027-01-01T16:00:00.000Z |

Run the read-only check from the repository root.

```sh
node scripts/verify-mainnet.mjs
```

The script checks finalized account ownership, executable flags, account layout and recorded expiry. Set `SOLANA_RPC_URL` to a mainnet RPC endpoint if the default public endpoint is rate limited. The snapshot verifies deployment and account state. It does not attest to trading volume, custody of the settlement signer, or source-to-bytecode equivalence.
