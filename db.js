// ============================================
// CEYLON ROOTS — MySQL Database Connection
// ============================================

const mysql = require('mysql2/promise');

// Create a connection pool (reuses connections, more efficient)
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || 'adev',
  database: process.env.DB_NAME     || 'ceylon_roots',
  port:     process.env.DB_PORT     || 3306,
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0
});

// Test the connection on startup
async function testConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ MySQL connected — ceylon_roots database ready!');
    conn.release();
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    console.error('   Make sure MySQL Workbench / MySQL Server is running.');
  }
}

testConnection();

module.exports = pool;