// One short-lived local Knolo stdio session. Only one outstanding request at a time.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';

export async function withKnolo(config, fn) {
  const bin = fileURLToPath(new URL('../node_modules/@knolo/mcp/bin/knolo-mcp.mjs', import.meta.url));
  const child = spawn(process.execPath, [bin, '--config', config], {stdio:['pipe','pipe','inherit']});
  const closed = once(child, 'close');
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const watchdog = setTimeout(() => child.kill(), 30000);
  let seq = 0;
  async function request(method, params, notify = false) {
    const id = notify ? undefined : ++seq;
    child.stdin.write(JSON.stringify({jsonrpc:'2.0', id, method, params}) + '\n');
    if (notify) return;
    for (;;) {
      const line = await lines.next();
      if (line.done) throw new Error('MCP closed before ' + method);
      const msg = JSON.parse(line.value);
      if (msg.id === undefined) continue;
      if (msg.id !== id || msg.error) throw new Error('MCP protocol error ' + JSON.stringify(msg.error));
      return msg.result;
    }
  }
  try {
    const hello = await request('initialize', {
      protocolVersion:'2025-06-18', capabilities:{}, clientInfo:{name:'carton-quotes',version:'1.0.0'}
    });
    if (hello.serverInfo?.name !== 'knolo' || hello.serverInfo.version !== '0.2.4') throw new Error('Unexpected MCP server');
    await request('notifications/initialized', {}, true);
    return await fn(async (name, args = {}) => {
      const result = await request('tools/call', {name, arguments:args});
      if (result.isError) throw new Error(result.content[0].text);
      return result.structuredContent;
    });
  } finally {
    child.stdin.end();
    try { await closed; } finally { clearTimeout(watchdog); }
  }
}
