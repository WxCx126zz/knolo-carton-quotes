import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {build, replay, root, write, json} from './evidence.mjs';
import {compare} from './quote.mjs';

const cases = [
  ['april',120,144,false,'willow-april',12000],
  ['may',120,144,false,'cedar',12300],
  ['april',120,143,false,'cedar',12300],
  ['april',120,144,true,'clarify',null],
  ['april',121,129,false,'no-fit',null],
  ['may',150,160,false,'elm',12800],
];
function answer(cards, month, needPieces, capacityPieces, birch) {
  const {months,always,optional,unit} = cards.rules;
  assert.equal(unit,'fen');
  if (!Object.hasOwn(months,month)) throw new Error('No verified schedule for '+month);
  const ids = [months[month],...always,...(birch ? [optional] : [])];
  const demand = {needPieces,capacityPieces};
  return {month,...demand, evidence:['rules',...ids], result:compare(ids.map(id => cards[id]),demand)};
}
function demo(cards) {
  return cases.map(([month,need,cap,birch,expected,fen]) => {
    const a = answer(cards,month,need,cap,birch);
    const r = a.result;
    const decision = r.status === 'choose' ? r.winners[0] : r.status;
    assert.equal(decision,expected);
    assert.equal(r.totalFen ?? null,fen);
    console.log(month.padEnd(6),need,cap,birch ? '+Birch' : '      ',decision.padEnd(14),fen ? 'CNY '+(fen/100).toFixed(2) : '');
    return a;
  });
}

const [mode='--check',...args] = process.argv.slice(2);
const dir = join(root,'evidence');
const tmp = mkdtempSync(join(tmpdir(),'carton-'));
try {
  if (mode === '--demo') {
    const cards = Object.fromEntries(['rules','willow-april','willow-may','cedar','elm','birch'].map(id =>
      [id,JSON.parse(readFileSync(join(root,'cards',id+'.md'),'utf8').trimEnd().split('\n').at(-1))]));
    console.log('Source preview only. Run npm run check to verify the receipts.');
    demo(cards);
  } else {
    if (!['--check','--record','--quote'].includes(mode)) throw new Error('Unknown command');
    if (mode === '--record') build(tmp,dir);
    if (mode === '--check') {
      const dest = join(tmp,'rebuild');
      build(tmp,dest);
      for (const name of ['pin.json','files.v5','policy.json'])
        assert.ok(readFileSync(join(dir,name)).equals(readFileSync(join(dest,name))),name+' changed in rebuild');
      console.log('PASS  byte-for-byte rebuild');
    }
    const cards = await replay(dir,tmp,mode === '--record');
    if (mode === '--quote') {
      if (args.length !== 3 && !(args.length === 4 && args[3] === 'birch')) throw new Error('Use MONTH NEED CAPACITY [birch]');
      if (!args.slice(1,3).every(n => /^[1-9]\d*$/.test(n) && Number.isSafeInteger(Number(n)))) throw new Error('Quantities must be positive safe decimal integers');
      console.log(JSON.stringify(answer(cards,args[0],Number(args[1]),Number(args[2]),args[3] === 'birch'),null,2));
    } else {
      const decisions = demo(cards);
      const file = join(dir,'answers.json');
      if (mode === '--record') write(file,decisions);
      else assert.deepEqual(decisions,json(file));
    }
  }
} finally {
  rmSync(tmp,{recursive:true,force:true});
}
