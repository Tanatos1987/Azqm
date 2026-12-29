import type { SQLiteDatabase } from 'expo-sqlite';
import { NUTRIENT_KEYS } from '@/data/nutrients';

const DB_VERSION = 4;

export const nutrientColumn = (key: string) => `n_${key}`;
const NUTRIENT_COLUMNS_SQL = NUTRIENT_KEYS.map((k) => `${nutrientColumn(k)} REAL NOT NULL DEFAULT 0`).join(',\n        ');

/**
 * Versioned migrations keyed off `PRAGMA user_version`. Passed as `onInit` to <SQLiteProvider>.
 * Nutrient columns are also added on every start if the nutrient list grew (see ensureNutrientColumns),
 * so adding a nutrient never needs a hand-written migration.
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;

  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS food_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        time_iso TEXT NOT NULL,
        meal TEXT NOT NULL DEFAULT 'snack',
        name TEXT NOT NULL,
        source TEXT NOT NULL,
        grams REAL,
        food_id TEXT,
        has_micros INTEGER NOT NULL DEFAULT 0,
        ${NUTRIENT_COLUMNS_SQL}
      );
      CREATE INDEX IF NOT EXISTS idx_food_entries_date ON food_entries(date);

      CREATE TABLE IF NOT EXISTS custom_foods (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        portion_label TEXT,
        portion_grams REAL,
        has_micros INTEGER NOT NULL DEFAULT 0,
        created_iso TEXT NOT NULL,
        ${NUTRIENT_COLUMNS_SQL}
      );

      CREATE TABLE IF NOT EXISTS favorites (
        food_id TEXT PRIMARY KEY NOT NULL,
        created_iso TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS weight_entries (
        date TEXT PRIMARY KEY NOT NULL,
        time_iso TEXT NOT NULL,
        weight_kg REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS hydration_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        time_iso TEXT NOT NULL,
        water_ml REAL NOT NULL DEFAULT 0,
        sodium_mg REAL NOT NULL DEFAULT 0,
        potassium_mg REAL NOT NULL DEFAULT 0,
        magnesium_mg REAL NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_hydration_entries_date ON hydration_entries(date);

      CREATE TABLE IF NOT EXISTS fasts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        start_iso TEXT NOT NULL,
        end_iso TEXT,
        goal_hours REAL NOT NULL
      );
    `);
  }

  if (version < 2) {
    // Progress photos (1.3.0). The images are files in the app's documents folder; rows hold the file names.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS progress_photos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        time_iso TEXT NOT NULL,
        pose TEXT NOT NULL,
        file TEXT NOT NULL UNIQUE,
        width INTEGER NOT NULL DEFAULT 0,
        height INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_progress_photos_date ON progress_photos(date);
    `);
  }

  if (version < 3) {
    // Body measurements in cm, one row per day, and "my dishes" (1.4.0). A dish is also a row of custom_foods with
    // the same id; `items` is the JSON list of its ingredients.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS body_measurements (
        date TEXT PRIMARY KEY NOT NULL,
        time_iso TEXT NOT NULL,
        waist REAL,
        hips REAL,
        chest REAL,
        arm REAL,
        thigh REAL,
        neck REAL
      );

      CREATE TABLE IF NOT EXISTS recipes (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        servings REAL NOT NULL DEFAULT 1,
        cooked_grams REAL,
        items TEXT NOT NULL,
        created_iso TEXT NOT NULL,
        updated_iso TEXT NOT NULL
      );
    `);
  }

  if (version < 4) {
    // Movement (1.7.0): steps of each day and the activities, src/db/movement.ts.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS daily_steps (
        date TEXT PRIMARY KEY NOT NULL,
        steps INTEGER NOT NULL,
        updated_iso TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        start_iso TEXT NOT NULL,
        activity_id TEXT NOT NULL,
        tempo TEXT NOT NULL,
        minutes REAL NOT NULL,
        kcal REAL NOT NULL,
        steps INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date);
    `);
  }

  await ensureNutrientColumns(db, 'food_entries');
  await ensureNutrientColumns(db, 'custom_foods');

  if (version < DB_VERSION) await db.execAsync(`PRAGMA user_version = ${DB_VERSION}`);
}

async function ensureNutrientColumns(db: SQLiteDatabase, table: string) {
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  const existing = new Set(cols.map((c) => c.name));
  for (const k of NUTRIENT_KEYS) {
    const col = nutrientColumn(k);
    if (!existing.has(col)) await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${col} REAL NOT NULL DEFAULT 0;`);
  }
}
