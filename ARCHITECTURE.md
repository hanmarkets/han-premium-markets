# Han Markets architecture

The market dashboard compares Upbit KRW quotes with Coinbase USD quotes using a USD/KRW reference. The spread between two asset premiums is expressed in percentage points. The executable premium view uses order-book depth for the requested size. Depth and FX data are external inputs and can become unavailable or stale.

## Mainnet trading and settlement

`mainnet.json` identifies the Solana program, settlement authority and configured market accounts. The trading client reads round state and builds transactions for approval in the user's Solana wallet. The Rust program validates accounts, escrows USDC and enforces its settlement and claim rules.

The configured settlement signer supplies the final spread. The program enforces the signer's authority and round rules. Price selection and calculation happen off-chain, so traders depend on that signer and the published price sources. The browser's review flow and replay tools expose supporting records. Review in the browser does not change what the deployed program accepts.

The optional GIWA Sepolia launchpad uses separate deployment and testnet infrastructure.

## Public HTTP API

| Method and path | Inputs | Behavior |
| --- | --- | --- |
| GET /api/executable-premium | None | Returns cached SOL order-book and FX inputs. Returns 503 when upstream inputs are unavailable. |
| GET /api/round-queue | None | Returns market rounds grouped by pair, including active rounds and history. Returns 503 if the queue cannot be read. |
| GET /api/settlement-review | market, a base58 market address | Returns the review record, 404 for an unknown market, or 503 when the record cannot be read. |
| GET /api/settlement-replay | read=history with an account key, or read=proof with a transaction signature | Returns finalized Solana history or transaction details. Invalid lookups return 400 and upstream failures return 503. |
| GET /api/scout-pro | wallet, a base58 wallet address | Returns eligibility data or 503 if balances or prices cannot be verified. |

Address checks on these HTTP routes validate the input format. Solana RPC and the program determine the account's existence, ownership and state.

Run `node --test tests/*.cjs` for analytics and HTTP validation tests. Run `cargo test --locked --manifest-path program/Cargo.toml` for the Rust test build. Both commands run in GitHub Actions on pushes and pull requests.
