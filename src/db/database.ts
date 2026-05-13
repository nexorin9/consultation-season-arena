import Database from 'better-sqlite3';
import { getDb, closeDatabase } from './init.js';

export { getDb, closeDatabase };

export interface DbOptions {
    filename?: string;
    options?: Database.Options;
}

let dbInstance: Database.Database | null = null;

export function createDbConnection(dbPath?: string): Database.Database {
    if (dbInstance) {
        return dbInstance;
    }

    const database = getDb();
    dbInstance = database;

    return database;
}

export function getDatabase(): Database.Database {
    return getDb();
}

export function testConnection(): boolean {
    try {
        const db = getDb();
        db.prepare('SELECT 1').get();
        return true;
    } catch {
        return false;
    }
}
