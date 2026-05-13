import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let db: Database.Database | null = null;

export function getDb(): Database.Database {
    if (db) return db;

    const dbPath = process.env.DB_PATH || join(__dirname, '..', '..', 'data', 'consultation.db');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    return db;
}

export function initDatabase(): Database.Database {
    const database = getDb();

    // Read and execute schema
    const schemaPath = join(__dirname, 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');

    database.exec(schema);

    return database;
}

export function closeDatabase(): void {
    if (db) {
        db.close();
        db = null;
    }
}

export function resetDatabase(): void {
    const database = getDb();
    database.exec(`
        DROP TABLE IF EXISTS consultation_responses;
        DROP TABLE IF EXISTS consultation_requests;
        DROP TABLE IF EXISTS season_standings;
        DROP TABLE IF EXISTS simulation_results;
        DROP TABLE IF EXISTS seasons;
        DROP TABLE IF EXISTS departments;
    `);

    // Reinitialize
    initDatabase();
}
