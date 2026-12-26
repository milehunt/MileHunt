import 'dotenv/config';
import { createApp } from './app.js';
import { ensureAdminFromEnv } from './lib/bootstrapAdmin.js';
import { getEnv } from './lib/env.js';
import { startProfileReminderScheduler } from './lib/profileReminder.js';

const env = getEnv();
const app = createApp();

void ensureAdminFromEnv()
  .catch((err) => {
    console.error('Admin bootstrap failed:', err);
  })
  .finally(() => {
    app.listen(env.PORT, () => {
      console.log(`MileHunt backend listening on http://localhost:${env.PORT}`);
      startProfileReminderScheduler();
    });
  });
