import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// 1. Initialize the MCP Server
const server = new McpServer({
  name: "WeatherAndAirQuality",
  version: "1.0.0",
});

// Graceful shutdown helpers
let transport;
let _shuttingDown = false;
async function shutdown(reason) {
  if (_shuttingDown) return;
  _shuttingDown = true;
  try {
    console.log(`Shutting down: ${reason}`);
    if (transport && typeof transport.close === "function") {
      await transport.close();
    }
    if (server && typeof server.disconnect === "function") {
      await server.disconnect();
    }
  } catch (err) {
    console.error("Error during shutdown:", err);
  } finally {
    process.exit(0);
  }
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  shutdown("uncaughtException");
});

// 2. Define the Tool
server.tool(
  "get-weather-and-air",
  "Fetches current weather and air quality for a specific city",
  {
    city: z.string().describe("The name of the city (e.g., London, Tokyo)"),
  },
  async ({ city }) => {
    try {
      // Step A: Geocoding
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
      const geoResp = await fetch(geoUrl);
      const geoData = await geoResp.json();

      if (!geoData.results || geoData.results.length === 0) {
        return {
          content: [{ type: "text", text: `Error: City '${city}' not found.` }],
          isError: true
        };
      }

      const { latitude, longitude, name, country } = geoData.results[0];

      // Step B: Weather & Air Quality (Fetching in parallel for speed)
      const [weatherResp, airResp] = await Promise.all([
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`),
        fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&hourly=european_aqi`)
      ]);

      const weatherData = await weatherResp.json();
      const airData = await airResp.json();
      
      const aqi = airData.hourly.european_aqi[0];
      let aqiLabel = "Unknown";
      if (aqi <= 20) aqiLabel = "Very Good";
      else if (aqi <= 40) aqiLabel = "Good";
      else if (aqi <= 60) aqiLabel = "Moderate";
      else if (aqi <= 80) aqiLabel = "Poor";
      else if (aqi <= 100) aqiLabel = "Very Poor";
      else aqiLabel = "Extremely Poor";

      // Step C: Return the data to the LLM
      const resultText = [
        `Location: ${name}, ${country}`,
        `Temperature: ${weatherData.current_weather.temperature}°C`,
        `Wind Speed: ${weatherData.current_weather.windspeed} km/h`,
        `Air Quality Index (AQI): ${aqi} (${aqiLabel})`
      ].join("\n");

      return {
        content: [{ type: "text", text: resultText }]
      };

    } catch (err) {
      return {
        content: [{ type: "text", text: `Server Error: ${err.message}` }],
        isError: true
      };
    }
  }
);

// 3. Start the server using STDIO
transport = new StdioServerTransport();
await server.connect(transport);
