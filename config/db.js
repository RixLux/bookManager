const mysql = require('mysql2/promise');
require('dotenv').config();

async function initializeDB() {
    // 1. Koneksi awal (tanpa nama database)
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
    });

    // 2. Buat Database jika belum ada
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\`;`);
    await connection.query(`USE \`${process.env.DB_NAME}\`;`);

    // 3. Buat Tabel-tabel secara otomatis (DDL)
    const tables = [
        `CREATE TABLE IF NOT EXISTS categories (
            id_kategori INT PRIMARY KEY AUTO_INCREMENT,
            nama_kategori VARCHAR(100)
        )`,
        `CREATE TABLE IF NOT EXISTS books (
            id_buku INT PRIMARY KEY AUTO_INCREMENT,
            judul VARCHAR(255),
            penulis VARCHAR(100),
            id_kategori INT,
            file_path VARCHAR(255)
        )`,
        `CREATE TABLE IF NOT EXISTS metadata (
            id_meta INT PRIMARY KEY AUTO_INCREMENT,
            id_buku INT UNIQUE,
            total_pages INT,
            file_size INT,
            FOREIGN KEY (id_buku) REFERENCES books(id_buku) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS reading_activities (
            id_track INT PRIMARY KEY AUTO_INCREMENT,
            id_user INT,
            id_buku INT,
            last_accessed DATETIME,
            FOREIGN KEY (id_buku) REFERENCES books(id_buku) ON DELETE CASCADE
        )`
    ];

    for (let sql of tables) {
        await connection.query(sql);
    }

    // 4. Isi data kategori default jika masih kosong
    const [rows] = await connection.query("SELECT COUNT(*) as count FROM categories");
    if (rows[0].count === 0) {
        await connection.query("INSERT INTO categories (id_kategori, nama_kategori) VALUES (1, 'Umum')");
    }

    console.log("✅ Database & Tabel siap digunakan.");
    return connection;
}

// Buat pool koneksi seperti biasa setelah inisialisasi
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
});

// Jalankan inisialisasi
initializeDB().catch(err => console.error("❌ Gagal inisialisasi DB:", err));

module.exports = pool;