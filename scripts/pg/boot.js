/* Local development Postgres (embedded, user-space binaries).
   Starts a persistent cluster under scripts/pg/data on port 5433 so the
   sandbox can run the full stack without external credentials.
   Run: node /home/z/my-project/scripts/pg/boot.js (stays in foreground) */
const EmbeddedPostgres = require('embedded-postgres').default;

const PORT = 5433;
const DATA = '/home/z/my-project/scripts/pg/data';

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: DATA,
    user: 'lewura',
    password: 'lewura',
    port: PORT,
    persistent: true,
  });
  await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase('lewura');
    console.log('database lewura created');
  } catch (e) {
    console.log('database lewura already exists');
  }
  console.log(`postgres ready on 127.0.0.1:${PORT} (data: ${DATA})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
