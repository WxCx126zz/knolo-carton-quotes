import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bestOrder,compare} from '../src/quote.mjs';

const one = {id:'a',packsPerCarton:2,piecesPerPack:6,priceFen:1000,priceBasis:'carton',
  minCartons:4,maxCartons:24,stepCartons:2,freightFen:3000,freeAtFen:12000};
const input = {needPieces:120,capacityPieces:144};
test('two more cartons save 1000 fen',()=>assert.deepEqual(bestOrder(one,input),
  {cartons:12,pieces:144,goodsFen:12000,freightFen:0,totalFen:12000}));
test('one fen blocks free freight',()=>assert.equal(bestOrder({...one,freeAtFen:12001},input).totalFen,13000));
test('one fewer space eliminates the larger order',()=>assert.equal(bestOrder(one,{...input,capacityPieces:143}).cartons,10));
test('unknown billing basis asks for clarification',()=>assert.deepEqual(compare([one,{...one,id:'b',priceBasis:null}],input),
  {status:'clarify',field:'priceBasis',suppliers:['b']}));
test('no fit',()=>assert.equal(compare([one],{needPieces:121,capacityPieces:135}).status,'no-fit'));
test('ties independent of listing order',()=>assert.deepEqual(compare([{...one,id:'z'},one],input).winners,['a','z']));
test('bad inputs fail closed',()=>{
  for(const change of [{priceBasis:'bag'},{priceFen:0},{stepCartons:0},{minCartons:25},{freeAtFen:undefined},{packsPerCarton:2.5}])
    assert.throws(()=>bestOrder({...one,...change},input));
  assert.throws(()=>compare([one,one],input));
  assert.throws(()=>bestOrder(one,{...input,needPieces:150}));
  assert.throws(()=>bestOrder({...one,priceFen:Number.MAX_SAFE_INTEGER},input));
});
