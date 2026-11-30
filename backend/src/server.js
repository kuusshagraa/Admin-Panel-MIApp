import { config } from "./config.js";
import { createApp } from "./app.js";

const app = createApp(config);

app.listen(config.port, () => {
  console.log(`Mood Indigo admin panel on http://localhost:${config.port}`);
  console.log(`Forwarding admin API calls to ${config.appBackendUrl}`);
  if (!config.cookieSecure) console.warn("COOKIE_SECURE=false: use only for local development.");
});
