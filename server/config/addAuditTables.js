const Database = require('./database');

async function addAuditTrailTables() {
  try {
    await Database.connect();
    console.log('Adding audit trail tables...');

    // Audit trail table for tracking all user actions
    await Database.run(`
      CREATE TABLE IF NOT EXISTS audit_trail (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id INTEGER,
        old_values TEXT,
        new_values TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )
    `);

    // Inventory transactions table for detailed stock movements
    await Database.run(`
      CREATE TABLE IF NOT EXISTS inventory_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        transaction_type TEXT NOT NULL CHECK(transaction_type IN ('purchase', 'sale', 'adjustment', 'return')),
        reference_type TEXT NOT NULL CHECK(reference_type IN ('purchase', 'sale', 'manual_adjustment')),
        reference_id INTEGER,
        quantity_change INTEGER NOT NULL,
        unit_cost DECIMAL(10,2),
        stock_before INTEGER NOT NULL,
        stock_after INTEGER NOT NULL,
        notes TEXT,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_reversed BOOLEAN DEFAULT FALSE,
        reversed_by INTEGER,
        reversed_at DATETIME,
        FOREIGN KEY (product_id) REFERENCES products (id),
        FOREIGN KEY (created_by) REFERENCES users (id),
        FOREIGN KEY (reversed_by) REFERENCES users (id)
      )
    `);

    // User permissions table for role-based access
    await Database.run(`
      CREATE TABLE IF NOT EXISTS user_permissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        permission TEXT NOT NULL,
        granted_by INTEGER NOT NULL,
        granted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (granted_by) REFERENCES users (id),
        UNIQUE(user_id, permission)
      )
    `);

    // User sessions table for tracking logins
    await Database.run(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL,
        ip_address TEXT,
        user_agent TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )
    `);

    // Add indexes for performance
    await Database.run('CREATE INDEX IF NOT EXISTS idx_audit_trail_user ON audit_trail(user_id)');
    await Database.run('CREATE INDEX IF NOT EXISTS idx_audit_trail_table ON audit_trail(table_name, record_id)');
    await Database.run('CREATE INDEX IF NOT EXISTS idx_audit_trail_created ON audit_trail(created_at)');
    
    await Database.run('CREATE INDEX IF NOT EXISTS idx_inventory_transactions_product ON inventory_transactions(product_id)');
    await Database.run('CREATE INDEX IF NOT EXISTS idx_inventory_transactions_type ON inventory_transactions(transaction_type)');
    await Database.run('CREATE INDEX IF NOT EXISTS idx_inventory_transactions_reference ON inventory_transactions(reference_type, reference_id)');

    await Database.run('CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id)');
    await Database.run('CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(token_hash)');

    console.log('✅ Audit trail tables created successfully');
    await Database.close();
  } catch (error) {
    console.error('❌ Error creating audit trail tables:', error);
  }
}

// Run if executed directly
if (require.main === module) {
  addAuditTrailTables()
    .then(() => {
      console.log('Audit trail setup completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Audit trail setup failed:', error);
      process.exit(1);
    });
}

module.exports = { addAuditTrailTables };