import {test} from 'node:test';
import {deepStrictEqual} from 'node:assert/strict';
import {bestOrder} from '../src/quote.mjs';

function enumerate(t, demand) {
  let best = null;
  for (let cartons = t.minCartons; cartons <= t.maxCartons; cartons += t.stepCartons) {
    const packs = cartons * t.packsPerCarton;
    const pieces = packs * t.piecesPerPack;
    if (pieces < demand.needPieces || pieces > demand.capacityPieces) continue;

    const units = {carton: cartons, pack: packs, piece: pieces};
    const goodsFen = units[t.priceBasis] * t.priceFen;
    const freightFen = t.freeAtFen !== null && goodsFen >= t.freeAtFen ? 0 : t.freightFen;
    const totalFen = goodsFen + freightFen;
    // Ascending enumeration keeps the smaller order on a tie.
    if (best === null || totalFen < best.totalFen) {
      best = {cartons, pieces, goodsFen, freightFen, totalFen};
    }
  }
  return best;
}

test('bestOrder matches exhaustive enumeration across 7,200 small cases', () => {
  const sizes = [[1, 1], [1, 4], [2, 3], [3, 2]];
  const limits = [[1, 1, 6], [2, 3, 8], [3, 2, 8], [2, 2, 5]];
  const demands = [[1, 48], [5, 12], [12, 12], [19, 36], [49, 50]];

  for (const [packsPerCarton, piecesPerPack] of sizes)
  for (const [minCartons, stepCartons, maxCartons] of limits)
  for (const priceBasis of ['carton', 'pack', 'piece'])
  for (const priceFen of [1, 7])
  for (const freightFen of [0, 7, 45])
  for (const freeAtFen of [null, 7, 21, 22, 42])
  for (const [needPieces, capacityPieces] of demands) {
    const terms = {
      id: 'test', packsPerCarton, piecesPerPack, priceBasis, priceFen,
      minCartons, stepCartons, maxCartons, freightFen, freeAtFen,
    };
    const demand = {needPieces, capacityPieces};
    const expected = enumerate(terms, demand);
    deepStrictEqual(bestOrder(terms, demand), expected, JSON.stringify({terms, demand}));
  }
});
