import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {withKnolo} from './mcp.mjs';

export const root = fileURLToPath(new URL('..', import.meta.url));
const bin = (pkg, name) => join(root, 'node_modules/@knolo', pkg, 'bin', name + '.mjs');
const box = bin('box', 'knolo-box');
const cli = bin('cli', 'knolo');
export const json = path => JSON.parse(readFileSync(path, 'utf8'));
export const write = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const run = (exe, ...args) => JSON.parse(execFileSync(process.execPath, [exe, ...args], {
  encoding:'utf8', cwd:root, timeout:30000, stdio:['ignore','pipe','pipe']
}));
const queries = {
  rules:'"carton comparison rules"', 'willow-april':'"willow april terms"',
  'willow-may':'"willow may terms"', cedar:'"cedar pack terms"',
  elm:'"elm piece terms"', birch:'"birch missing terms"'
};

export function build(tmp, dest) {
  // Only stage the named public text files. An unrelated file or symlink in
  // another local directory must never expand the scope of a release.
  const cards = join(tmp, 'cards');
  mkdirSync(cards);
  for (const id of Object.keys(queries)) copyFileSync(join(root,'cards',id+'.md'), join(cards,id+'.md'));
  const config = join(tmp,'box.json');
  const work = join(tmp,'build');
  write(config, {output:work, grokHome:join(tmp,'empty'), agentId:'box', autoRebuild:false,
    scopes:{files:{roots:[cards]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}});
  run(box, 'build', '--config', config);
  const report = run(box, 'export', '--config', config, '--out', join(tmp,'public'), '--scope','files','--license','Apache-2.0');
  assert.equal(report.ok, true);
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.overrides, []);
  assert.equal(report.images.length, 1);
  const {sha256, stateRoot, chunks, path} = report.images[0];
  assert.equal(chunks, Object.keys(queries).length);
  mkdirSync(dest,{recursive:true});
  copyFileSync(path, join(dest,'files.v5'));
  copyFileSync(join(work,'policy.json'), join(dest,'policy.json'));
  write(join(dest,'pin.json'), {sha256,stateRoot});
}

// Independent of receipt integrity. An authentic receipt from another month
// still verifies against the same image. Bind each query to the live object.
function bind(bundle, key, hit, pin) {
  const r = bundle.receipt;
  assert.equal(r.query, queries[key], 'wrong tariff query');
  assert.equal(r.stateRoot, pin.stateRoot);
  assert.equal(r.byteSha256, pin.sha256);
  assert.equal(r.imageId, 'files');
  assert.equal(r.match, 'all');
  assert.equal(r.hitCount, 1);
  assert.deepEqual(r.returned,[{objectId:hit.objectId,start:hit.start,end:hit.end}]);
  assert.equal(r.queryResult.planRoot, hit.planRoot);
  assert.equal(r.queryResult.resultRoot, hit.resultRoot);
  assert.equal(r.authorization.decision, 'allow');
  assert.equal(bundle.redacted.caller,true);
  assert.equal(Object.hasOwn(r,'caller'),false);
}
function verify(file, pack) {
  const result = run(cli, 'receipt','verify',file,'--pack',pack);
  assert.equal(result.ok,true);
  assert.equal(result.decision,'allow');
  assert.equal(result.integrity,'record-and-replay');
  assert.equal(result.redactedCaller,true);
  const cite = run(cli, 'receipt','cite',file,'--pack',pack);
  assert.equal(cite.version, 'knolo-verified-answer-v1');
  return {verify:result,cite};
}

export async function replay(dir, tmp, record = false) {
  const config = join(tmp, 'mcp.json');
  const pack = join(dir,'files.v5');
  const pin = json(join(dir,'pin.json'));
  write(config, {agentId:'box', auditDir:join(tmp,'audit'), mounts:[{
    id:'files', agents:['box'], principal:'box:reader', ...pin, path:pack, policyPath:join(dir,'policy.json')
  }]});
  const cards = {};
  const hits = {};
  await withKnolo(config, async call => {
    const {mounts} = await call('knolo_status');
    assert.equal(mounts.length,1);
    assert.equal(mounts[0].status,'ready');
    assert.equal(mounts[0].stateRoot,pin.stateRoot);
    const {results} = await call('knolo_verify');
    assert.equal(results[0].valid,true);
    assert.equal(results[0].byteSha256,pin.sha256);
    assert.equal((await call('knolo_search',{query:'"willow june terms"'})).hits.length,0);
    assert.ok((await call('knolo_search',{query:'willow'})).hits.length > 1);
    for (const [key,query] of Object.entries(queries)) {
      const {hits:found} = await call('knolo_search',{query});
      assert.equal(found.length,1,key);
      const hit = found[0];
      assert.equal(hit.match,'all');
      const {imageId,objectId,stateRoot} = hit;
      const obj = await call('knolo_get',{imageId,objectId,stateRoot});
      assert.equal(obj.objectId,objectId);
      assert.equal(obj.stateRoot,pin.stateRoot);
      const source = readFileSync(join(root,'cards',key+'.md'),'utf8').trimEnd();
      const [header,...parts] = obj.content.split('\n\n');
      assert.equal(header.split('\n')[0],'source: cards/'+key+'.md');
      assert.equal(parts.join('\n\n'), source);
      const data = JSON.parse(obj.content.split('\n').at(-1));
      assert.equal(data.id,key);
      cards[key] = data;
      hits[key] = hit;
    }
  });
  const receipts = join(dir,'receipts');
  if (record) mkdirSync(receipts, {recursive:true});
  const bundles = {};
  for (const [key,hit] of Object.entries(hits)) {
    const file = join(receipts,key+'.json');
    const fresh = record ? file : join(tmp,key+'.json');
    const result = run(cli,'receipt','export',hit.receiptId,'--config',config,'--redact','--out',fresh);
    assert.equal(result.redactedCaller,true);
    bind(json(fresh),key,hit,pin);
    const current = verify(fresh,pack);
    assert.equal(current.verify.receiptId,hit.receiptId);
    const checked = record ? current : verify(file,pack);
    bundles[key] = json(file);
    bind(bundles[key],key,hit,pin);
    for (const [kind,data] of Object.entries(checked)) {
      const path = join(receipts,key+'.'+kind+'.json');
      if (record) write(path,data);
      else assert.deepEqual(json(path),data);
    }
    console.log('PASS  '+key.padEnd(13)+'  '+checked.verify.integrity+'  '+checked.cite.version);
  }
  let rejected = 0;
  for (const [id,bundle] of Object.entries(bundles)) {
    for (const [other,hit] of Object.entries(hits)) {
      if (other === id) continue;
      assert.throws(() => bind(bundle,other,hit,pin),/wrong tariff query/);
      rejected++;
    }
  }
  const copy = readFileSync(pack);
  copy[Math.floor(copy.length/2)] ^= 1;
  const wrong = join(tmp,'wrong.v5');
  writeFileSync(wrong,copy);
  for (const op of ['verify','cite']) {
    const bad = spawnSync(process.execPath,[cli,'receipt',op,join(receipts,'rules.json'),'--pack',wrong],{encoding:'utf8',timeout:30000});
    assert.equal(bad.status,1);
    assert.match(bad.stderr,/digest mismatch/i);
    if (op === 'cite') assert.equal(bad.stdout,'');
  }
  console.log('PASS  '+rejected+' valid but misplaced receipts rejected by app, mutated image rejected by verify and cite');
  return cards;
}
