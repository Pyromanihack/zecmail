# Canvas preview for Masquerade

## Try it offline

Run the following from `v015/zecnero-wallet-gui` with Node installed.

```sh
node tools/build-katex-source.cjs --check
node tools/canvas-preview.cjs Canvas.html
```

Open `Canvas.html` locally. The example shows the LaTeX source, a drawing and the reconstructed post. Click **Edit** on either preview card, change it and save it back into the draft. **Export text** writes the formatted UTF-8 body including its board and format headers. Open the page in a second browser, choose **Import text** and select that file. The page does not retain drafts when closed. It contains no wallet. It does not request network resources.

Use **Copy** to paste just the Markdown into a Canvas-enabled native client. Select the desired board and **Live preview**. Enable the Markdown reading switch to see the result. The native community and mail editors also offer their own formula and drawing buttons. Normal wallet review and confirmation still apply there. A public post exposes the source including drawing labels and coordinates. Canvas does not change the mail encryption scheme.

## Representation

The existing `ZMD1` format carries fenced blocks named `math`, `latex` and `zdraw`. The first two contain a supported subset of TeX math syntax. For example,

```math
v = \sqrt{\frac{GM}{r}}
```

A `zdraw` block contains a single `ZD1:` string. This is a compact custom drawing format for simple diagrams. Full Excalidraw files, external images, macros and arbitrary SVG are outside the format. See [the example post](../tools/fixtures/orbit.zmd) for the actual wire text. Older readers can display the underlying text or code blocks.

The board marker and format header count toward the 4,000-byte community body limit. The Chinese orbit fixture is 849 bytes including both headers. The native wire test signs it with a test key and splits it into three memo parts. The exact number and fee depend on the final message and transaction. The exported text contains no signatures or payment authorization.

Drawings and formulas add no attachment, CID or external download. Ordinary image attachments still follow the existing media flow. Anyone with a complete signed post and a compatible reader can reconstruct its diagram even after the author disconnects. Text metrics and font rendering can vary across devices.

## Implementation and limits

- The Markdown renderer recognizes at most eight formula blocks and three drawings per message. Unsupported data falls back to source. Each editor also applies its existing byte budget.
- A restricted worker runs the bundled KaTeX 0.19.4 parser. Trust is disabled. Expansion, size, execution time, tree depth and node count are bounded. The host reconstructs allowed MathML elements and attributes. The worker depends on a pinned internal tree API, so rerun the parser tests before changing KaTeX. Its MIT license and source integrity checks are included.
- `ui/js/zdraw.js` packs up to 64 objects and 1,024 points into a 960 × 400 coordinate space. One stroke can contain up to 192 points. Each label is at most 96 UTF-8 bytes. Shape records carry a type, color and style, integer coordinates and optional label or pen deltas. The binary data is encoded as unpadded base64url. The decoder validates the data before drawing with Canvas 2D.
- The native desktop and Android sources use the shared editor. The web community reader also renders these blocks. The standalone page demonstrates drafting without connecting a wallet. The HTML wallet and the public reader are separate network-enabled applications.

## Regression checks

```sh
node --test tools/zmath.test.cjs tools/zdraw.test.cjs
node tools/canvas-preview.test.cjs Canvas.html screenshots
node tools/markdown.test.cjs
cargo test --locked --manifest-path src-tauri/Cargo.toml --bin zecnero-wallet-gui community::wire::tests
```

Browser tests require Playwright and an installed browser, using Edge on Windows. Native tests need the project's Rust toolchain and platform dependencies. The signed fixture check runs locally with test data. It does not submit a transaction.
