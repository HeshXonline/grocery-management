const express = require('express');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get inventory levels
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { low_stock_only, category } = req.query;
    
    let sql = `
      SELECT 
        i.*,
        p.name,
        p.sku,
        p.unit,
        p.selling_price,
        p.reorder_level,
        c.name as category_name,
        (i.current_stock * i.average_cost) as stock_value,
        CASE WHEN i.current_stock <= p.reorder_level THEN 1 ELSE 0 END as is_low_stock
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (low_stock_only === 'true') {
      sql += ' AND i.current_stock <= p.reorder_level';
    }
    
    if (category) {
      sql += ' AND p.category_id = ?';
      params.push(category);
    }
    
    sql += ' ORDER BY is_low_stock DESC, p.name';
    
    const inventory = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: inventory
    });
  } catch (error) {
    console.error('Get inventory error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update stock level manually (admin only)
router.put('/:productId', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    const { productId } = req.params;
    const { current_stock, average_cost } = req.body;

    // Validate input
    if (current_stock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Stock cannot be negative'
      });
    }

    // Update inventory
    const result = await Database.run(`
      UPDATE inventory 
      SET current_stock = ?, average_cost = ?, last_updated = CURRENT_TIMESTAMP
      WHERE product_id = ?
    `, [current_stock, average_cost || 0, productId]);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Get updated inventory
    const updatedInventory = await Database.get(`
      SELECT 
        i.*,
        p.name,
        p.sku,
        p.unit,
        p.selling_price,
        p.reorder_level,
        (i.current_stock * i.average_cost) as stock_value
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      WHERE i.product_id = ?
    `, [productId]);

    res.json({
      success: true,
      message: 'Inventory updated successfully',
      data: updatedInventory
    });
  } catch (error) {
    console.error('Update inventory error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get stock summary
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const summary = await Database.get(`
      SELECT 
        COUNT(*) as total_products,
        SUM(current_stock) as total_stock_units,
        SUM(current_stock * average_cost) as total_stock_value,
        COUNT(CASE WHEN current_stock <= p.reorder_level THEN 1 END) as low_stock_products,
        COUNT(CASE WHEN current_stock = 0 THEN 1 END) as out_of_stock_products
      FROM inventory i
      JOIN products p ON i.product_id = p.id
    `);
    
    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Get inventory summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;