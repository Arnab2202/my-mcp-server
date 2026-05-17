# my-mcp-server

Small MCP server exposing a `get-weather-and-air` tool.

Requirements
- Node.js >= 18 (uses top-level await and built-in fetch)

Quick start
```powershell
# Install deps
npm install

# Run the server
npm start
```

Notes
- The server listens over STDIO (used by MCP clients). It prints logs to stdout.
- Graceful shutdown is handled for SIGINT/SIGTERM and uncaught exceptions.

Stopping
- Press Ctrl+C in the terminal running the server, or run:
```powershell
Get-Process -Name node | Stop-Process
```
