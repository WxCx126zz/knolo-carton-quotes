# Carton Quotes · 整箱比价

Can a one-fen change in a freight rule flip a purchase decision? This bilingual Knolo example uses two nearly identical, simultaneously searchable schedules. **Both receipts verify. Only one schedule applies.** A warehouse limit can flip the same decision without changing either price.

The example buys blank labels in whole cartons from one supplier. All suppliers, dates, units and prices are fictional. No shopping service, private data, model, account or hosted database is used.

## Try it

From this directory with Node.js 22 or 24 and npm, run

```sh
npm run demo
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run quote -- april 120 144
npm run quote -- may 120 144
npm run quote -- april 120 144 birch
```

The first command previews the Markdown source without dependencies. Only the install needs the npm registry. The check and quote commands use the local pinned MCP server. The quote takes a month, minimum pieces, maximum pieces and an optional fourth supplier. It prints the costs and evidence IDs. For each ID see `evidence/receipts/<id>.json`, `<id>.verify.json` and `<id>.cite.json`.

## What should an agent recommend?

| Schedule | Need | Capacity | Outcome | Reason |
|---|---:|---:|---|---|
| April | 120 | 144 | Willow · CNY 120 | 12 cartons qualify for free shipping. 10 would cost CNY 130. |
| May | 120 | 144 | Cedar · CNY 123 | Willow now requires CNY 120.01. The next eligible order exceeds capacity. |
| April | 120 | 143 | Cedar · CNY 123 | The 144-label shipment no longer fits. |
| April with Birch | 120 | 144 | Ask the seller | CNY 3.50 per piece, pack or carton? |
| April | 121 | 129 | No offer fits | The next feasible sizes are 144, 140 and 160. |
| May | 150 | 160 | Elm · CNY 128 | The eight-carton minimum now fits. |

See [the decisions](evidence/answers.json), [April](cards/willow-april.md), [May](cards/willow-may.md), [pack pricing](cards/cedar.md), [piece pricing](cards/elm.md) and [the incomplete quote](cards/birch.md). Amounts in JSON are integer fen, 100 per CNY. The [rules](cards/rules.md) route the month and suppliers. The final line in each card carries machine-readable data. The calculator reads that data from the retrieved object after checking it against the shipped source.

Within one freight band a positive carton price makes the total strictly increasing. Evaluate the smallest feasible order and, if different, the first eligible free shipment. Round from the supplier minimum in whole increments. Check stock and storage for each candidate. Break total-cost ties by fewer pieces and expose remaining ties. This model excludes split orders, taxes, multiple price breaks and other currencies.

## Reproduce the evidence

```sh
node_modules/.bin/knolo receipt verify evidence/receipts/willow-april.json --pack evidence/files.v5
node_modules/.bin/knolo receipt cite evidence/receipts/willow-april.json --pack evidence/files.v5
```

[Verification output](evidence/receipts/willow-april.verify.json) · [Citation output](evidence/receipts/willow-april.cite.json) · [Image pin](evidence/pin.json)

- SHA-256 `a19097c3623a714eb8f7589bb0f3b785a6eb2d172693921940221f729badee04`
- stateRoot `sha256-2a4b0c30cc9cb3d12c151e4e62aff8b84cd53891d5219d667f3babc88f2ea125`

The check runs the unit tests, including an independent exhaustive oracle on 7,200 inputs. It rebuilds the six files with knolo-box in an empty directory, compares image, policy and pin byte for byte, and mounts the published copy over local stdio. It uses knolo_status, knolo_verify, knolo_search and knolo_get. A broad Willow lookup is ambiguous, and June has no match. Six precise queries must each retrieve exactly one matching card.

The CLI exports redacted fresh receipts and verifies and cites both fresh and shipped copies. The application checks query, plan, hit, result root and pin. It rejects all 30 off-diagonal query substitutions. A one-byte change to a temporary image must fail verification and prevent citation. A receipt establishes retrieval integrity. Arithmetic and applicability are checked separately. The receipt does not certify any real-world price or purchase.

To adapt this example, edit the bilingual cards and data, update the expected scenarios and query map as needed, run `node src/replay.mjs --record` to **replace local evidence**, update the documented pin, then run the check. Share only public cards and queries. Redaction preserves the search text. Receipt IDs and timestamps vary on a fresh recording.

## Provenance

Created and tested with OpenAI Codex for [Knolo challenge #294, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). Original synthetic examples and code under [Apache-2.0](LICENSE). The lockfile pins @knolo/box 0.1.2, @knolo/mcp 0.2.4 and @knolo/cli 6.2.11. Upstream workflows include [pack sharing](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [portable receipts](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).
