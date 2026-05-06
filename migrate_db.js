const { getDatabase } = require('./database/db');

const db = getDatabase();

try {
  // Check if target_media_id column exists
  const columns = db.pragma('table_info(rules)');
  const hasTargetMediaId = columns.some(c => c.name === 'target_media_id');
  
  if (!hasTargetMediaId) {
    console.log('Adding target_media_id and target_media_data to rules table...');
    db.exec(`
      ALTER TABLE rules ADD COLUMN target_media_id TEXT;
      ALTER TABLE rules ADD COLUMN target_media_data TEXT;
    `);
    console.log('Migration completed successfully.');
  } else {
    console.log('Columns already exist. Skipping migration.');
  }
} catch (e) {
  console.error('Migration failed:', e);
}
