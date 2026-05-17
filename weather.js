#!/usr/bin/env node
import { Client } from './node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js';
import { StdioClientTransport } from './node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js';
import { CallToolResultSchema } from './node_modules/@modelcontextprotocol/sdk/dist/esm/types.js';
import readline from 'node:readline';

function extractCityFromPhrase(phrase) {
  if (!phrase) return null;
  const re = /weather(?:\s+in|\s+at)?\s+([\w\s'-]+)/i;
  const m = phrase.match(re);
  if (m && m[1]) return m[1].trim();
  if (phrase.split(' ').length <= 3) return phrase.trim();
  return null;
}

async function promptInput(promptText) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise(resolve => rl.question(promptText, a => { rl.close(); resolve(a); }));
  return String(answer || '').trim();
}

async function run() {
  let raw = process.argv.slice(2).join(' ').trim();

  if (!raw) {
    // If piped input exists, read it
    if (!process.stdin.isTTY) {
      raw = (await new Promise(resolve => {
        let data = '';
        process.stdin.on('data', chunk => data += chunk);
        process.stdin.on('end', () => resolve(data));
      })).trim();
    }
  }

  if (!raw) {
    raw = await promptInput('Enter city or phrase (e.g. "tell me the weather in Patna"): ');
  }

  const city = extractCityFromPhrase(raw) || raw;
  if (!city) {
    console.error('Could not extract a city from input. Please try again.');
    process.exit(2);
  }

  console.log(`Querying weather for: ${city}`);

  const client = new Client({ name: 'weather-cli', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: 'node', args: ['index.js'], cwd: process.cwd(), stderr: 'pipe' });
  transport.stderr?.on('data', chunk => process.stderr.write(`[server stderr] ${chunk}`));

  await client.connect(transport);
  try {
    const result = await client.request({ method: 'tools/call', params: { name: 'get-weather-and-air', arguments: { city } } }, CallToolResultSchema);
    const text = (result.content || []).find(c => c.type === 'text')?.text;
    console.log(text ?? JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Error calling tool:', err);
  } finally {
    await transport.close();
  }
}

run().catch(err => { console.error(err); process.exit(1); });
