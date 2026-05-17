import { Client } from '../node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js';
import { StdioClientTransport } from '../node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js';
import { CallToolResultSchema } from '../node_modules/@modelcontextprotocol/sdk/dist/esm/types.js';

async function run() {
  console.log('Starting smoke client...');
  const client = new Client({ name: 'smoke-client', version: '1.0.0' });

  const transport = new StdioClientTransport({
    command: 'node',
    args: ['index.js'],
    cwd: process.cwd(),
    stderr: 'pipe'
  });

  transport.stderr?.on('data', chunk => {
    process.stderr.write(`[server stderr] ${chunk}`);
  });

  await client.connect(transport);
  console.log('Connected to server. Listing tools...');
  const tools = await client.listTools();
  console.log('Available tools:', tools.tools.map(t => t.name).join(', '));

  const city = process.argv[2] || 'Stockholm';
  console.log(`Calling get-weather-and-air for ${city} (non-task)...`);
  try {
    const result = await client.request({ method: 'tools/call', params: { name: 'get-weather-and-air', arguments: { city } } }, CallToolResultSchema);
    const text = (result.content || []).find(c => c.type === 'text')?.text;
    console.log('Result:', text ?? JSON.stringify(result, null, 2));
  }
  catch (err) {
    console.error('Tool call error:', err);
  }
  finally {
    await transport.close();
    process.exit(0);
  }
}

run().catch(err => {
  console.error('Smoke client error:', err);
  process.exit(1);
});
