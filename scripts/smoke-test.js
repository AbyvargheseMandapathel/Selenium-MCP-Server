import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverPath = path.resolve(__dirname, '../dist/index.js');

console.log('🧪 Starting Selenium MCP Server Smoke Test...');
console.log(`Target: ${serverPath}`);

const proc = spawn('node', [serverPath], {
  stdio: ['pipe', 'pipe', 'inherit']
});

let responseBuffer = '';

proc.stdout.on('data', (data) => {
  responseBuffer += data.toString();
  const lines = responseBuffer.split('\n');
  
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i].trim();
    if (line) {
      try {
        const msg = JSON.parse(line);
        if (msg.id === 1 && msg.result) {
          console.log('\n✅ Server initialized successfully!');
          console.log(`Protocol version: ${msg.result.protocolVersion}`);
          console.log(`Server Name: ${msg.result.serverInfo.name} v${msg.result.serverInfo.version}`);

          // Request list of tools
          sendToolsListRequest();
        } else if (msg.id === 2 && msg.result) {
          console.log('\n✅ Tools listed successfully!');
          console.log(`Total tools registered: ${msg.result.tools.length}`);
          console.log('\nRegistered Tools:');
          msg.result.tools.forEach((t) => {
            console.log(`  - ${t.name.padEnd(22)} : ${t.description.split('.')[0]}`);
          });
          
          console.log('\n🎉 Smoke test passed successfully! Closing server...');
          proc.kill();
          process.exit(0);
        }
      } catch (err) {
        console.error('Failed to parse line:', line, err);
      }
    }
  }
  responseBuffer = lines[lines.length - 1];
});

function sendInitializeRequest() {
  const initMsg = {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: {
        name: 'smoke-test-client',
        version: '1.0.0'
      }
    }
  };
  proc.stdin.write(JSON.stringify(initMsg) + '\n');
}

function sendToolsListRequest() {
  const listToolsMsg = {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {}
  };
  proc.stdin.write(JSON.stringify(listToolsMsg) + '\n');
}

// Kick off initialization
sendInitializeRequest();

setTimeout(() => {
  console.error('\n❌ Smoke test timed out after 10s');
  proc.kill();
  process.exit(1);
}, 10000);
