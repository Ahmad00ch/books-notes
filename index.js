import express from 'express';
import pg from 'pg'
import multer from 'multer'
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
const db = new pg.Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT || 5432),
});
db.connect();

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));


app.get('/', async (req, res) => {
    try {
        const sortBy = req.query.sort || null;
        const result = await db.query('SELECT * FROM books ORDER BY rating DESC');
        res.render('index', { books: result.rows, sortBy });
    } catch (error) {
        console.error('Error rendering index:', error);
        res.status(500).send('Server error');
    }
});

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/')
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new Error('Only image files are allowed!'));
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }
});



app.get('/api/books', async (req, res) => {
    try {
        const sortBy = req.query.sort;
        let orderBy = "rating DESC";

        if (sortBy === "rating") {
            orderBy = "rating DESC";
        } else if (sortBy === "recency") {
            orderBy = "date_read DESC NULLS LAST";
        } else if (sortBy === "title") {
            orderBy = "title ASC";
        }

        const result = await db.query(`SELECT * FROM books ORDER BY ${orderBy}`);

        res.json({
            success: true,
            books: result.rows,
            sortBy: sortBy
        });
    } catch (error) {
        console.error("Error fetching books:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});


app.get('/api/books/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const result = await db.query(`SELECT * FROM books WHERE id = ($1)`, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, error: "Book not found" });
        }

        res.json({
            success: true,
            book: result.rows[0]
        });
    } catch (error) {
        console.error("Error fetching book:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/books/:id/delete', async (req, res) => {
    try {
        const id = req.params.id;
        await db.query(`DELETE FROM books WHERE id = ($1)`, [id]);

        res.json({
            success: true,
            message: "Book deleted successfully"
        });
    } catch (error) {
        console.error("Error deleting book:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});


app.get('/api/books/:id/edit', async (req, res) => {
    try {
        const id = req.params.id;
        const result = await db.query(`SELECT * FROM books WHERE id = ($1)`, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, error: "Book not found" });
        }

        res.json({
            success: true,
            book: result.rows[0]
        });
    } catch (error) {
        console.error("Error fetching book for edit:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});


app.put('/api/books/:id', upload.single("cover_image"), async (req, res) => {
    try {
        const id = req.params.id;
        const result = await db.query("SELECT * FROM books WHERE id = $1", [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, error: "Book not found" });
        }

        const old = result.rows[0];
        let { title, author, rating, date_read, notes } = req.body;

        const cover = req.file ? req.file.filename : old.cover_image;

        await db.query(
            `UPDATE books SET title =$1, author=$2, cover_image=$3, rating=$4, date_read=$5, notes=$6 WHERE id = $7`,
            [title, author, cover, rating, date_read || null, notes || null, id]
        );

        res.json({
            success: true,
            message: "Book updated successfully"
        });
    } catch (error) {
        console.error("Error updating book:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});




app.post('/api/books', upload.single("cover_image"), async (req, res) => {
    try {
        const title = req.body.title;
        const author = req.body.author;
        const cover = req.file?.filename || null;
        const rating = req.body.rating;
        const date_read = req.body.date_read || null;
        const notes = req.body.notes || null;

        // Insert new book into database
        const result = await db.query(
            "INSERT INTO books (title, author, cover_image, rating, date_read, notes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
            [title, author, cover, rating, date_read, notes]
        );

        res.json({
            success: true,
            message: "Book created successfully",
            book: result.rows[0]
        });
    } catch (error) {
        console.error("Error creating book:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});



app.get('/new', (req, res) => {
    res.render('form', { book: null });
});


app.post('/add', upload.single('cover_image'), async (req, res) => {
    try {
        const title = req.body.title;
        const author = req.body.author;
        const cover = req.file?.filename || null;
        const rating = req.body.rating;
        const date_read = req.body.date_read || null;
        const notes = req.body.notes || null;

        await db.query(
            "INSERT INTO books (title, author, cover_image, rating, date_read, notes) VALUES ($1, $2, $3, $4, $5, $6)",
            [title, author, cover, rating, date_read, notes]
        );

        res.redirect('/');
    } catch (error) {
        console.error('Error adding book:', error);
        res.status(500).send('Server error');
    }
});


app.get('/edit/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const result = await db.query('SELECT * FROM books WHERE id = $1', [id]);
        if (result.rows.length === 0) return res.status(404).send('Book not found');
        res.render('form', { book: result.rows[0] });
    } catch (error) {
        console.error('Error fetching book for edit:', error);
        res.status(500).send('Server error');
    }
});

app.post('/edit/:id', upload.single('cover_image'), async (req, res) => {
    try {
        const id = req.params.id;
        const result = await db.query('SELECT * FROM books WHERE id = $1', [id]);
        if (result.rows.length === 0) return res.status(404).send('Book not found');

        const old = result.rows[0];
        const title = req.body.title;
        const author = req.body.author;
        const cover = req.file ? req.file.filename : old.cover_image;
        const rating = req.body.rating;
        const date_read = req.body.date_read || null;
        const notes = req.body.notes || null;

        await db.query(
            `UPDATE books SET title =$1, author=$2, cover_image=$3, rating=$4, date_read=$5, notes=$6 WHERE id = $7`,
            [title, author, cover, rating, date_read, notes, id]
        );

        res.redirect(`/book/${id}`);
    } catch (error) {
        console.error('Error updating book via web form:', error);
        res.status(500).send('Server error');
    }
});


app.get('/book/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const result = await db.query('SELECT * FROM books WHERE id = $1', [id]);
        if (result.rows.length === 0) return res.status(404).send('Book not found');
        res.render('book-detail', { book: result.rows[0] });
    } catch (error) {
        console.error('Error rendering book detail:', error);
        res.status(500).send('Server error');
    }
});

app.post('/delete/:id', async (req, res) => {
    try {
        const id = req.params.id;
        await db.query('DELETE FROM books WHERE id = $1', [id]);
        res.redirect('/');
    } catch (error) {
        console.error('Error deleting book via web:', error);
        res.status(500).send('Server error');
    }
});


app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});