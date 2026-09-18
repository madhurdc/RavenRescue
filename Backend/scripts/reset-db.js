const fs = require('fs');
const config = require('../src/config');

for (const suffix of ['', '-wal', '-shm']) {
  const file = config.dbPath + suffix;
  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
    console.log(`Removed ${file}`);
  }
}

console.log('Database reset. It will be recreated on next server start.');
