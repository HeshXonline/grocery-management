const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('./database');

async function initializeDatabase() {
  try {
    // Ensure database directory exists
    const dbDir = path.join(__dirname, '../database');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    await Database.connect();

    // Create tables
    await createTables();
    await createViews();
    await createIndexes();
    await insertSampleData();

    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing database:', error);
  }
}

async function createTables() {
  console.log('Creating database tables...');

  // Users table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'staff' CHECK(role IN ('admin', 'staff')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Categories table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Suppliers table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Products table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      category_id INTEGER,
      unit TEXT NOT NULL DEFAULT 'pcs',
      selling_price DECIMAL(10,2) NOT NULL,
      reorder_level INTEGER DEFAULT 10,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories (id)
    )
  `);

  // Inventory table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER UNIQUE NOT NULL,
      current_stock INTEGER DEFAULT 0,
      average_cost DECIMAL(10,2) DEFAULT 0,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
    )
  `);

  // Purchases table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER,
      invoice_number TEXT,
      purchase_date DATE NOT NULL,
      total_amount DECIMAL(10,2) NOT NULL,
      notes TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplier_id) REFERENCES suppliers (id),
      FOREIGN KEY (created_by) REFERENCES users (id)
    )
  `);

  // Purchase items table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS purchase_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_cost DECIMAL(10,2) NOT NULL,
      total_cost DECIMAL(10,2) NOT NULL,
      FOREIGN KEY (purchase_id) REFERENCES purchases (id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products (id)
    )
  `);

  // Sales table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT UNIQUE NOT NULL,
      sale_date DATE NOT NULL,
      total_amount DECIMAL(10,2) NOT NULL,
      total_cost DECIMAL(10,2) NOT NULL,
      profit DECIMAL(10,2) NOT NULL,
      customer_name TEXT,
      notes TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users (id)
    )
  `);

  // Sale items table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price DECIMAL(10,2) NOT NULL,
      unit_cost DECIMAL(10,2) NOT NULL,
      total_price DECIMAL(10,2) NOT NULL,
      total_cost DECIMAL(10,2) NOT NULL,
      profit DECIMAL(10,2) NOT NULL,
      FOREIGN KEY (sale_id) REFERENCES sales (id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products (id)
    )
  `);

  // Expenses table
  await Database.run(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      expense_date DATE NOT NULL,
      receipt_number TEXT,
      notes TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users (id)
    )
  `);

  console.log('✅ Tables created successfully');
}

async function createViews() {
  console.log('Creating database views...');

  // Daily profit view
  await Database.run(`
    CREATE VIEW IF NOT EXISTS daily_profit AS
    SELECT 
      DATE(sale_date) as date,
      SUM(total_amount) as revenue,
      SUM(total_cost) as cost_of_goods_sold,
      SUM(profit) as gross_profit,
      COALESCE(expenses.total_expenses, 0) as total_expenses,
      (SUM(profit) - COALESCE(expenses.total_expenses, 0)) as net_profit
    FROM sales
    LEFT JOIN (
      SELECT 
        DATE(expense_date) as date,
        SUM(amount) as total_expenses
      FROM expenses
      GROUP BY DATE(expense_date)
    ) expenses ON DATE(sales.sale_date) = expenses.date
    GROUP BY DATE(sale_date)
    ORDER BY date DESC
  `);

  // Low stock view
  await Database.run(`
    CREATE VIEW IF NOT EXISTS low_stock_products AS
    SELECT 
      p.id,
      p.name,
      p.sku,
      c.name as category,
      i.current_stock,
      p.reorder_level,
      (p.reorder_level - i.current_stock) as shortage
    FROM products p
    JOIN inventory i ON p.id = i.product_id
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE i.current_stock <= p.reorder_level
    ORDER BY shortage DESC
  `);

  // Product sales summary view
  await Database.run(`
    CREATE VIEW IF NOT EXISTS product_sales_summary AS
    SELECT 
      p.id,
      p.name,
      p.sku,
      c.name as category,
      COUNT(si.id) as times_sold,
      SUM(si.quantity) as total_quantity_sold,
      SUM(si.total_price) as total_revenue,
      SUM(si.profit) as total_profit,
      AVG(si.unit_price) as avg_selling_price
    FROM products p
    LEFT JOIN sale_items si ON p.id = si.product_id
    LEFT JOIN categories c ON p.category_id = c.id
    GROUP BY p.id, p.name, p.sku, c.name
    ORDER BY total_revenue DESC
  `);

  console.log('✅ Views created successfully');
}

async function createIndexes() {
  console.log('Creating database indexes...');

  await Database.run('CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory(product_id)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchase_date)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_sales_receipt ON sales(receipt_number)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date)');
  await Database.run('CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category)');

  console.log('✅ Indexes created successfully');
}

async function insertSampleData() {
  console.log('Inserting sample data...');

  // Check if data already exists
  const existingUser = await Database.get('SELECT id FROM users LIMIT 1');
  if (existingUser) {
    console.log('Sample data already exists, skipping...');
    return;
  }

  // Insert admin user (password: admin123)
  const hashedPassword = await bcrypt.hash('admin123', 10);
  await Database.run(`
    INSERT INTO users (username, email, password, role) 
    VALUES (?, ?, ?, ?)
  `, ['admin', 'admin@grocery.com', hashedPassword, 'admin']);

  // Insert sample categories
  const categories = [
    ['Beverages', 'Soft drinks, juices, water'],
    ['Dairy', 'Milk, cheese, yogurt'],
    ['Snacks', 'Chips, crackers, cookies'],
    ['Household', 'Cleaning supplies, toiletries'],
    ['Fresh Produce', 'Fruits and vegetables']
  ];

  for (const [name, description] of categories) {
    await Database.run('INSERT INTO categories (name, description) VALUES (?, ?)', [name, description]);
  }

  // Insert sample supplier
  await Database.run(`
    INSERT INTO suppliers (name, contact_person, phone, email, address) 
    VALUES (?, ?, ?, ?, ?)
  `, ['ABC Distributors', 'John Smith', '+1234567890', 'john@abc.com', '123 Main St, City']);

  // Insert sample products
  const products = [
    ['Coca Cola 500ml', 'COKE500', 1, 'bottle', 1.50],
    ['Whole Milk 1L', 'MILK1L', 2, 'liter', 2.99],
    ['Lay\'s Chips', 'CHIPS001', 3, 'pack', 1.99],
    ['Toilet Paper 4-pack', 'TP4PACK', 4, 'pack', 3.49],
    ['Bananas', 'BANANA', 5, 'kg', 1.20]
  ];

  for (const [name, sku, categoryId, unit, price] of products) {
    const result = await Database.run(`
      INSERT INTO products (name, sku, category_id, unit, selling_price, reorder_level) 
      VALUES (?, ?, ?, ?, ?, ?)
    `, [name, sku, categoryId, unit, price, 20]);

    // Initialize inventory for each product
    await Database.run(`
      INSERT INTO inventory (product_id, current_stock, average_cost) 
      VALUES (?, ?, ?)
    `, [result.id, 50, price * 0.7]); // 30% markup
  }

  console.log('✅ Sample data inserted successfully');
}

// Run initialization if this file is executed directly
if (require.main === module) {
  initializeDatabase()
    .then(() => {
      console.log('Database initialization completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database initialization failed:', error);
      process.exit(1);
    });
}

module.exports = { initializeDatabase };