const mysql = require('mysql2/promise');
require('dotenv').config();

const fs = require('fs');
const path = require('path');

const poolInit = async () => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS
    });
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\`;`);
    await connection.query(`USE \`${process.env.DB_NAME}\`;`);

    // Optionally load schema if tables don't exist
    const [tables] = await connection.query('SHOW TABLES');
    if (tables.length === 0) {
        console.log('Database empty. Initializing schema...');
        const schema = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8');
        const queries = schema.split(';').filter(q => q.trim().length > 0);
        for (let query of queries) {
            await connection.query(query);
        }
        console.log('Schema initialized successfully.');

        // Seeding initial data (optional)
        const seed = fs.readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');
        const seedQueries = seed.split(';').filter(q => q.trim().length > 0);
        for (let query of seedQueries) {
            await connection.query(query);
        }
        console.log('Initial data seeded successfully.');
    }

    await connection.end();
};

// We wrap the pool in a proxy or just export the pool as usual
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Run initialization
poolInit().catch(err => console.error('Database Initialization Failed:', err));

module.exports = pool;
