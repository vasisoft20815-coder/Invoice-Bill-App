const express = require('express');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize Database
let db;

async function initDB() {
    db = await open({
        filename: './invoice.db',
        driver: sqlite3.Database
    });

    // Create Settings Table
    await db.exec(`
        CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shop_name TEXT,
            shop_address TEXT,
            shop_phone TEXT,
            shop_email TEXT,
            shop_gst TEXT,
            invoice_prefix TEXT DEFAULT 'INV',
            currency_symbol TEXT DEFAULT '₹'
        )
    `);

    // Create Items Table
    await db.exec(`
        CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            unit TEXT DEFAULT 'kg',
            category TEXT,
            is_active INTEGER DEFAULT 1
        )
    `);

    // Create Invoices Table
    await db.exec(`
        CREATE TABLE IF NOT EXISTS invoices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            invoice_number TEXT UNIQUE NOT NULL,
            customer_name TEXT NOT NULL,
            customer_phone TEXT,
            customer_address TEXT,
            place TEXT,
            items_json TEXT NOT NULL,
            subtotal REAL NOT NULL,
            tax_rate REAL DEFAULT 0,
            tax_amount REAL DEFAULT 0,
            total_amount REAL NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Insert default settings if not exists
    const settingsCount = await db.get('SELECT COUNT(*) as count FROM settings');
    if (settingsCount.count === 0) {
        await db.run(`
            INSERT INTO settings (shop_name, shop_address, shop_phone, shop_email)
            VALUES ('Your Shop Name', 'Shop Address', '1234567890', 'shop@email.com')
        `);
    }

    console.log('Database initialized successfully');
}

// Settings Routes
app.get('/api/settings', async (req, res) => {
    try {
        const settings = await db.get('SELECT * FROM settings LIMIT 1');
        res.json(settings || {});
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/settings', async (req, res) => {
    try {
        const { shop_name, shop_address, shop_phone, shop_email, shop_gst, invoice_prefix, currency_symbol } = req.body;
        
        await db.run(`
            UPDATE settings SET 
                shop_name = ?, shop_address = ?, shop_phone = ?, 
                shop_email = ?, shop_gst = ?, invoice_prefix = ?, currency_symbol = ?
            WHERE id = 1
        `, [shop_name, shop_address, shop_phone, shop_email, shop_gst, invoice_prefix, currency_symbol]);
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Items Routes
app.get('/api/items', async (req, res) => {
    try {
        const items = await db.all('SELECT * FROM items WHERE is_active = 1 ORDER BY name');
        res.json(items);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/items', async (req, res) => {
    try {
        const { name, price, unit, category } = req.body;
        const result = await db.run(
            'INSERT INTO items (name, price, unit, category) VALUES (?, ?, ?, ?)',
            [name, price, unit, category]
        );
        res.json({ id: result.lastID, success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/items/:id', async (req, res) => {
    try {
        const { name, price, unit, category } = req.body;
        await db.run(
            'UPDATE items SET name = ?, price = ?, unit = ?, category = ? WHERE id = ?',
            [name, price, unit, category, req.params.id]
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/items/:id', async (req, res) => {
    try {
        await db.run('UPDATE items SET is_active = 0 WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Invoices Routes
app.get('/api/invoices', async (req, res) => {
    try {
        const invoices = await db.all('SELECT * FROM invoices ORDER BY created_at DESC');
        res.json(invoices);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/invoices/:id', async (req, res) => {
    try {
        const invoice = await db.get('SELECT * FROM invoices WHERE id = ?', [req.params.id]);
        res.json(invoice);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/invoices', async (req, res) => {
    try {
        const { invoice_number, customer_name, customer_phone, customer_address, place, items, subtotal, tax_rate, tax_amount, total_amount } = req.body;
        
        const result = await db.run(`
            INSERT INTO invoices 
            (invoice_number, customer_name, customer_phone, customer_address, place, items_json, subtotal, tax_rate, tax_amount, total_amount)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [invoice_number, customer_name, customer_phone, customer_address, place, JSON.stringify(items), subtotal, tax_rate, tax_amount, total_amount]);
        
        res.json({ id: result.lastID, success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/invoices/:id', async (req, res) => {
    try {
        const { invoice_number, customer_name, customer_phone, customer_address, place, items, subtotal, tax_rate, tax_amount, total_amount } = req.body;
        
        await db.run(`
            UPDATE invoices SET 
                invoice_number = ?, customer_name = ?, customer_phone = ?, 
                customer_address = ?, place = ?, items_json = ?, 
                subtotal = ?, tax_rate = ?, tax_amount = ?, total_amount = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [invoice_number, customer_name, customer_phone, customer_address, place, JSON.stringify(items), subtotal, tax_rate, tax_amount, total_amount, req.params.id]);
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Generate next invoice number
app.get('/api/invoices/next-number', async (req, res) => {
    try {
        const settings = await db.get('SELECT invoice_prefix FROM settings LIMIT 1');
        const prefix = settings?.invoice_prefix || 'INV';
        
        const lastInvoice = await db.get(`
            SELECT invoice_number FROM invoices 
            WHERE invoice_number LIKE ? 
            ORDER BY invoice_number DESC LIMIT 1
        `, [`${prefix}%`]);
        
        let nextNumber = 1;
        if (lastInvoice) {
            const lastNum = parseInt(lastInvoice.invoice_number.replace(prefix, ''));
            nextNumber = lastNum + 1;
        }
        
        res.json({ invoice_number: `${prefix}${String(nextNumber).padStart(5, '0')}` });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Start Server
initDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
});