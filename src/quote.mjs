// All quantities and fen must cross the public API as exact JSON integers.
// Products and ceiling divisions are evaluated with BigInt, even when two
// ordinary inputs have a product above Number.MAX_SAFE_INTEGER.
function integer(n, field, min = 1) {
  if (!Number.isSafeInteger(n) || n < min) throw new RangeError('Invalid ' + field);
  return BigInt(n);
}
function output(n) {
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Result exceeds safe integer range');
  return Number(n);
}
const ceilDiv = (n, d) => (n + d - 1n) / d;

export function bestOrder(t, demand) {
  const need = integer(demand.needPieces, 'needPieces');
  const capacity = integer(demand.capacityPieces, 'capacityPieces');
  if (capacity < need) throw new RangeError('capacityPieces below needPieces');
  const packs = integer(t.packsPerCarton, 'packsPerCarton');
  const pieces = packs * integer(t.piecesPerPack, 'piecesPerPack');
  const min = integer(t.minCartons, 'minCartons');
  const step = integer(t.stepCartons, 'stepCartons');
  const max = integer(t.maxCartons, 'maxCartons');
  if (max < min) throw new RangeError('maxCartons below minCartons');
  if (!['carton', 'pack', 'piece'].includes(t.priceBasis)) throw new TypeError('Missing or invalid priceBasis');
  const perCarton = integer(t.priceFen, 'priceFen') * {carton: 1n, pack: packs, piece: pieces}[t.priceBasis];
  const freight = integer(t.freightFen, 'freightFen', 0);
  const threshold = t.freeAtFen === null ? null : integer(t.freeAtFen, 'freeAtFen');
  const align = n => n <= min ? min : min + ceilDiv(n - min, step) * step;

  // Delivered cost strictly increases within each of the two freight bands.
  // Only the first feasible point of each band can win.
  const first = align(ceilDiv(need, pieces));
  const candidates = [first];
  if (threshold !== null && first * perCarton < threshold) candidates.push(align(ceilDiv(threshold, perCarton)));
  let best = null;
  for (const cartons of candidates) {
    if (cartons > max || cartons * pieces > capacity) continue;
    const goodsFen = cartons * perCarton;
    const freightFen = threshold !== null && goodsFen >= threshold ? 0n : freight;
    const totalFen = goodsFen + freightFen;
    if (!best || totalFen < best.totalFen) best = {cartons, pieces: cartons * pieces, goodsFen, freightFen, totalFen};
  }
  return best && Object.fromEntries(Object.entries(best).map(([key, value]) => [key, output(value)]));
}

export function compare(offers, demand) {
  if (!Array.isArray(offers) || !offers.length) throw new TypeError('No offers');
  const seen = new Set();
  const missing = [];
  const costs = [];
  for (const offer of offers) {
    const {id} = offer;
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || seen.has(id)) throw new Error('Invalid or duplicate offer');
    seen.add(id);
    if (offer.priceBasis === null) missing.push(id);
    else costs.push({id, order: bestOrder(offer, demand)});
  }
  if (missing.length) return {status:'clarify', field:'priceBasis', suppliers:missing.sort()};
  const ranked = costs.filter(c => c.order).sort((a, b) =>
    a.order.totalFen - b.order.totalFen || a.order.pieces - b.order.pieces);
  if (!ranked.length) return {status:'no-fit', costs};
  const {totalFen, pieces} = ranked[0].order;
  const winners = ranked.filter(c => c.order.totalFen === totalFen && c.order.pieces === pieces).map(c => c.id).sort();
  return {status:winners.length === 1 ? 'choose' : 'tie', winners, totalFen, pieces, costs};
}
