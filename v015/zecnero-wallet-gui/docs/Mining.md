# Zecmail Masquerade · Canvas + CPU mining preview

## Try the dashboard

Open Mining from the desktop Wallet, Inbox or Community sidebar. The wallet must be on Mainnet, unlocked and backed up. The installer is separate from the Start button. Installation checks a fixed official archive and its executable against the project hashes. The application requests no elevated rights, starts no miner on launch and makes no change to antivirus settings. The miner is optional. The offline demonstration has no wallet bridge and shows sample telemetry.

1. Choose **Pool** or **Solo** and select a thread budget. Eco uses a quarter of available logical threads, Balanced half and Max all. Fractional counts round up. These are thread counts, not limits on temperature, watts or overall utilization. Leave about 2.3 GB of free memory even in Eco.
2. Type the Stratum host and port, or choose a port in the **Pool directory**. Verify the payout type, worker, fee, TLS status and the complete address before starting. Only the project pool TLS entry has a pinned certificate fingerprint. Regular TCP is unencrypted. A pool sees the origin IP, payout login and worker. No wallet signing keys or seed are passed to it.
3. The default is the wallet's current unified Orchard receiver or transparent mining address, depending on the operator. A manually entered address is preserved across pool changes and is checked by the native wallet library. Check ownership yourself. A checksum cannot prove ownership. For the external bridge the displayed address is a reminder only.
4. Click **Start mining**, check the review, give consent and confirm. Stop before changing settings. While navigating in the wallet, a floating Stop button is available. Locking the wallet, changing networks, or quitting the app ends mining. There is also a heartbeat timeout if the interface disappears. A fresh wallet session requires a fresh review.

## Compare Max with standalone XMRig

Max uses all available logical threads and leaves the mining thread priority at the XMRig default, as in a standalone run with `-t N` and no priority override. Eco and Balanced keep their lower priority. All modes allow the system to schedule other work. The app keeps MSR writes and huge pages disabled. It does not request administrator rights.

Run one miner at a time. Use the same engine, algorithm, pool, thread count and power settings. Wait for the dataset and at least a minute of samples, then compare several **60s** readings with the middle number on XMRig's `10s/60s/15m` line. A dash means a sample is unavailable. The larger reading and the chart use **10s**. These readings describe local work, independent of how a pool estimates speed from shares.

The five-stage animation stays active at full load. With all worker slots busy it targets 20 frames per second, leaving more time for the miner. Pause FX lets you compare rendering on and off. Minimizing the window suspends the animation and switches the dashboard to a lightweight heartbeat. Wallet and node synchronization continue. CPU temperature, other work and memory bandwidth can affect sustained performance.

## Pool modes

The list is an offline snapshot from the [Zecnero pool directory](https://zecnero.org/mine/pools). Third parties run their own pools. Verify availability, fee schedules and terms with the operator. K1Pool needs a separate account, so the wallet lists it for reference only. The UI offers only ports whose settlement mode was identified. For custom pools a user must check the actual payment scheme with the operator. A mode selector alone cannot make a pool pay SOLO.

- The project pool supports pooled mining on `stratum.zecnero.org:3334` with TLS. It requires a Mainnet unified address with an Orchard receiver.
- Dedicated SOLO examples include `xtrapool.net:23340` with TLS and `zmr.ariabrain.com:3395` for a unified address, or `zmr.rabidmining.com:9034` for a transparent address. Check the matching port for pooled earnings. Joining an operator's SOLO port does not create a private full node.
- Local bridge mode requires an already configured and synchronized `zecnerod` and `zecnero-bridge`. The default loopback Stratum port is 3333. The node's actual `miner_address` determines the beneficiary. Verify it separately before starting. This preview does not install a bridge, change the node, or send a wallet address to override node configuration. See [the project's solo guide](https://docs.zecnero.org/docs/mining/pools-vs-solo).

## Telemetry

The desktop view reads the local CPU model independently of the miner. The thread count in the header shows the worker count reported by the engine next to the number of logical threads available to the application. The dashboard uses a filtered stream of job announcements, difficulty, dataset readiness, worker memory, huge pages, 10-second and 60-second hashrate samples and share responses. A stale sample or lost connection stops the flow. An accepted share does not establish that a payout occurred. Wallet credits list direct block rewards only.

Select any of the five stages to inspect it. The animation represents job input, scratchpad memory, VM execution, the v2 commitment and the pool target. A blue sweep indicates a new job. Green and red responses correspond to accepted and rejected shares. Program markers and memory movement are slowed-down illustrations. The miner does not expose a live instruction trace, nonce values or per-thread memory addresses to this display. Pause FX freezes the view only. Use Stop mining to stop the engine.

The visual follows the [Zecnero key schedule](https://docs.zecnero.org/docs/pool-operators/key-schedule), [Stratum submission rules](https://docs.zecnero.org/docs/pool-operators/stratum-and-submit) and [RandomX v2 design](https://github.com/tevador/RandomX/blob/v2.0.1/doc/design_v2.md).

## Local demo and languages

The HTML demo runs offline with sample events. The optional `--local-cpu` build argument records the build machine’s model and logical thread count in that file. Omit it for a generic sample CPU. A browser opening the file later does not probe that computer for its CPU model. Neither mode launches a miner.

English, Simplified Chinese, Korean, French, Japanese, Italian and German are available. The built-in dictionaries translate UI text locally. User messages, addresses, numeric values and unrecognized backend errors keep their original content.

## Verification

The [official downloads](https://zecnero.org/mainnet) for mainnet-v1.0.2 use the same three miner archives as the signed mainnet-v1.0.1 records included under `release-desktop/node/upstream`. Verification uses both archive digests and executable digests in `BUILD-INFO.txt`. The only supported miner is the pinned [xmrig-zecnero](https://gitlab.com/zecnero/xmrig-zecnero) with [Mainnet configuration](https://docs.zecnero.org/docs/mining/xmrig-config). Custom executable paths, arbitrary arguments, login passwords, persistent services and automatic updates are outside this preview.

From `v015/zecnero-wallet-gui` run the following with the project dependencies installed.

```sh
node --test tools/mining-provenance.test.cjs
node --test tools/extended-languages.test.cjs
node tools/wallet-icons.cjs
node tools/card-fee.cjs
node tools/mining-preview.cjs Zecmail-Mining-Demo.html
node tools/mining-ui.test.cjs .
cargo test --release --locked --manifest-path src-tauri/Cargo.toml --bin zecnero-wallet-gui -- mining::
```

Browser tests require Playwright. Rust tests use an inert child process. Test builds disallow real miner startup and downloads. This unsigned Windows preview has had no live mining, payout test, macOS build or Linux execution test.
