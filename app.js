const express = require('express');
const multer = require('multer');
const { PDFDocument } = require('pdf-lib');
const fs = require('fs');
const db = require('./config/db');
const path = require('path');


const app = express();
const dir = './assets';

// --- 1. MIDDLEWARE (Wajib di urutan paling atas) ---
app.use(express.urlencoded({ extended: true })); // Agar bisa baca form kategori
app.use(express.json());
app.use(express.static('public')); // Agar bisa baca CSS/JS Bootstrap

// Pastikan folder assets ada
if (!fs.existsSync(dir)){
    fs.mkdirSync(dir);
}

// --- 2. KONFIGURASI MULTER ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'assets/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

app.set('view engine', 'ejs');

// --- 3. ROUTE TAMBAH KATEGORI ---
app.post('/kategori', async (req, res) => {
    const { nama_kategori } = req.body;
    try {
        if (!nama_kategori) return res.send("Nama kategori tidak boleh kosong.");
        await db.query("INSERT INTO categories (nama_kategori) VALUES (?)", [nama_kategori]);
        res.redirect('/');
    } catch (err) {
        console.error(err);
        res.status(500).send("Gagal menambah kategori.");
    }
});

// --- 4. ROUTE UPLOAD PDF ---
// Pastikan name="pdfFile" di input file EJS sama dengan di bawah ini
app.post('/upload', upload.single('pdfFile'), async (req, res) => {
    try {
        // Cek apakah file benar-benar ada di request
        if (!req.file) {
            return res.status(400).send("File tidak ditemukan. Pastikan name pada input adalah 'pdfFile'");
        }

        const { id_kategori } = req.body;
        const dataBuffer = fs.readFileSync(req.file.path);

        let judul = req.file.originalname;
        let penulis = 'Anonim';
        let hal = 0;

        try {
            const pdfDoc = await PDFDocument.load(dataBuffer, { ignoreEncryption: true });
            judul = pdfDoc.getTitle() || req.file.originalname;
            penulis = pdfDoc.getAuthor() || 'Anonim';
            hal = pdfDoc.getPageCount() || 0;
        } catch (pdfErr) {
            console.warn("Gagal ekstrak metadata:", pdfErr.message);
        }

        const [result] = await db.query(
            'INSERT INTO books (judul, penulis, id_kategori, file_path) VALUES (?, ?, ?, ?)',
            [judul, penulis, id_kategori, req.file.filename]
        );

        await db.query(
            'INSERT INTO metadata (id_buku, total_pages, file_size) VALUES (?, ?, ?)',
            [result.insertId, hal, req.file.size]
        );

        res.redirect('/');
    } catch (error) {
        console.error("Proses Database Gagal:", error);
        res.status(500).send("Gagal memproses: " + error.message);
    }
});

// --- 5. ROUTE HOME ---
app.get('/', async (req, res) => {
    try {
        const [books] = await db.query(`
            SELECT b.id_buku, b.judul, b.penulis, m.total_pages, m.file_size, c.nama_kategori
            FROM books b
                     LEFT JOIN metadata m ON b.id_buku = m.id_buku
                     LEFT JOIN categories c ON b.id_kategori = c.id_kategori
        `);
        const [categories] = await db.query("SELECT * FROM categories");
        res.render('index', { books, categories });
    } catch (err) {
        res.status(500).send("Kesalahan database: " + err.message);
    }
});

// --- 6. ROUTE TRACKING & BACA ---
app.get('/baca/:id', async (req, res) => {
    const idBuku = req.params.id;
    try {
        const [rows] = await db.query('SELECT file_path FROM books WHERE id_buku = ?', [idBuku]);
        if (rows.length > 0) {
            const filePath = path.join(__dirname, 'assets', rows[0].file_path);
            await db.query('INSERT INTO reading_activities (id_user, id_buku, last_accessed) VALUES (1, ?, NOW())', [idBuku]);
            res.sendFile(filePath);
        } else {
            res.status(404).send("File tidak ditemukan.");
        }
    } catch (err) {
        res.status(500).send("Gagal membuka buku.");
    }
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));