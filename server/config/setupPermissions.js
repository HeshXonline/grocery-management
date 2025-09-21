const Database = require('./database');

async function setupDefaultPermissions() {
  try {
    console.log('Setting up default permissions...');

    // Initialize database connection
    await Database.connect();
    
    // Define all available permissions
    const permissions = [
      'view_audit_trail',
      'view_inventory_transactions',
      'view_user_sessions',
      'manage_users',
      'manage_products',
      'manage_inventory',
      'manage_sales',
      'manage_purchases',
      'manage_expenses',
      'manage_suppliers',
      'manage_categories',
      'view_reports',
      'manage_settings'
    ];

    // Get admin user ID
    const adminUser = await Database.get('SELECT id FROM users WHERE role = ? LIMIT 1', ['admin']);
    
    if (!adminUser) {
      console.log('No admin user found. Creating default admin user...');
      
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 10);
      
      const result = await Database.run(`
        INSERT INTO users (username, email, password, role)
        VALUES (?, ?, ?, ?)
      `, ['admin', 'admin@store.com', hashedPassword, 'admin']);
      
      adminUser.id = result.id;
      console.log('Admin user created with ID:', adminUser.id);
    }

    // Grant all permissions to admin user
    for (const permission of permissions) {
      try {
        await Database.run(`
          INSERT OR IGNORE INTO user_permissions (user_id, permission)
          VALUES (?, ?)
        `, [adminUser.id, permission]);
        console.log(`Granted permission '${permission}' to admin user`);
      } catch (error) {
        console.log(`Permission '${permission}' already exists for admin user`);
      }
    }

    console.log('Default permissions setup completed!');
    
    // Display current permissions
    const userPermissions = await Database.all(`
      SELECT permission FROM user_permissions WHERE user_id = ?
    `, [adminUser.id]);
    
    console.log('Admin user permissions:');
    userPermissions.forEach(p => {
      console.log(`  - ${p.permission}`);
    });

  } catch (error) {
    console.error('Error setting up permissions:', error);
  }
}

// Run the setup if this file is executed directly
if (require.main === module) {
  setupDefaultPermissions()
    .then(() => {
      console.log('Permission setup complete');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Setup failed:', error);
      process.exit(1);
    });
}

module.exports = setupDefaultPermissions;