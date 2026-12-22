import 'dotenv/config';
import { createApp } from './app.js';
import { getEnv } from './lib/env.js';

const env = getEnv();
const app = createApp();

app.listen(env.PORT, () => {
  console.log(`MileHunt backend listening on http://localhost:${env.PORT}`);
});
