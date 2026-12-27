# Zecmail Masquerade · Canvas + CPU mining preview

## Try the dashboard

Open Mining from the desktop Wallet, Inbox or Community sidebar. The wallet must be on Mainnet, unlocked and backed up. The installer is separate from the Start button. Installation checks a fixed official archive and its executable against the project hashes. The application requests no elevated rights, starts no miner on launch and makes no change to antivirus settings. The miner is optional. The offline demonstration has no wallet bridge and shows sample telemetry.

1. Choose **Pool** or **Solo** and select a thread budget. Eco uses a quarter of available logical threads, Balanced half and Max all. Fractional counts round up. These are thread counts, not limits on temperature, watts or overall utilization. Leave about 2.3 GB of free memory even in Eco.
2. Type the Stratum host and port, or choose a port in the **Pool directory**. Verify the payout type, worker, fee, TLS status and the complete address before starting. Only the project pool TLS entry has a pinned certificate fingerprint. Regular TCP is unencrypted. A pool sees the origin IP, payout login and worker. No wallet signing keys or seed are passed to it.
3. The default is the wallet's current unified Orchard receiver or transparent mining address, depending on the operator. A manually entered address is preserved across pool changes and is checked by the native wallet library. Check ownership yourself. A checksum cannot prove ownership. For the external bridge the displayed address is a reminder only.
4. Click **Start mining**, check the review, give consent and confirm. Stop before changing settings. While navigating in the wallet, a floating Stop button is available. Locking the wallet, changing networks, or quitting the app ends mining. There is also a heartbeat timeout if the interface disappears. A fresh wallet session requires a fresh review.

## Pool modes

The list is an offline snapshot from the [Zecnero pool directory](https://zecnero.org/mine/pools). Third parties run their own pools. Verify availability, fee schedules and terms with the operator. K1Pool needs a separate account, so the wallet lists it for reference only. The UI offers only ports whose settlement mode was identified. For custom pools a user must check the actual payment scheme with the operator. A mode selector alone cannot make a pool pay SOLO.

- The project pool supports pooled mining on `stratum.zecnero.org:3334` with TLS. It requires a Mainnet unified address with an Orchard receiver.
- Dedicated SOLO examples include `xtrapool.net:23340` with TLS and `zmr.ariabrain.com:3395` for a unified address, or `zmr.rabidmining.com:9034` for a transparent address. Check the matching port for pooled earnings. Joining an operator's SOLO port does not create a private full node.
- Local bridge mode requires an already configured and synchronized `zecnerod` and `zecnero-bridge`. The default loopback Stratum port is 3333. The node's actual `miner_address` determines the beneficiary. Verify it separately before starting. This preview does not install a bridge, change the node, or send a wallet address to override node configuration. See [the project's solo guide](https://docs.zecnero.org/docs/mining/pools-vs-solo).

## Telemetry

The process runs with one explicit pool configuration. The frontend sees sanitized numerical job, rate, share and latency data. The three-stage animation illustrates activity. It does not capture raw CPU instructions. Credit history includes only positive direct coinbase entries in recent wallet history. A share is not a payment. Pooled payments are ordinary transfers and cannot reliably be classified using this data. The app does not invent earnings, network hashrate, temperatures or power draw.

## Verification

The [official downloads](https://zecnero.org/mainnet) for mainnet-v1.0.2 use the same three miner archives as the signed mainnet-v1.0.1 records included under `release-desktop/node/upstream`. Verification uses both archive digests and executable digests in `BUILD-INFO.txt`. The only supported miner is the pinned [xmrig-zecnero](https://gitlab.com/zecnero/xmrig-zecnero) with [Mainnet configuration](https://docs.zecnero.org/docs/mining/xmrig-config). Custom executable paths, arbitrary arguments, login passwords, persistent services and automatic updates are outside this preview.

From `v015/zecnero-wallet-gui` run the following with the project dependencies installed.

```sh
node --test tools/mining-provenance.test.cjs
node tools/mining-preview.cjs Zecmail-Mining-Demo.html
node tools/mining-ui.test.cjs .
cargo test --release --locked --manifest-path src-tauri/Cargo.toml --bin zecnero-wallet-gui -- mining::
```

Browser tests require Playwright. Rust tests use a harmless child process. Test builds disallow real miner startup and downloads. There has been no live mining, payout test, production release signing, macOS build or Linux execution test for this preview.
