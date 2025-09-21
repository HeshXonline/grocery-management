const express = require('express');
const { validationResult } = require('express-validator');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { validateProduct } = require('../middleware/validation');
const { auditLogger, captureOldValues, logInventoryTransaction } = require('../middleware/audit');

const router = express.Router();

// Get all products with inventory info
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { category, search, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        p.*,
        c.name as category_name,
        i.current_stock,
        i.average_cost,
        CASE WHEN i.current_stock <= p.reorder_level THEN 1 ELSE 0 END as is_low_stock
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN inventory i ON p.id = i.product_id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (category) {
      sql += ' AND p.category_id = ?';
      params.push(category);
    }
    
    if (search) {
      sql += ' AND (p.name LIKE ? OR p.sku LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    
    sql += ' ORDER BY p.name LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const products = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: products
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single product
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    const product = await Database.get(`
      SELECT 
        p.*,
        c.name as category_name,
        i.current_stock,
        i.average_cost
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN inventory i ON p.id = i.product_id
      WHERE p.id = ?
    `, [id]);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    
    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create new product
router.post('/', authenticateToken, validateProduct, auditLogger('CREATE', 'products'), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { name, sku, category_id, unit, selling_price, reorder_level = 10, description } = req.body;

    // Check if SKU already exists
    const existingProduct = await Database.get('SELECT id FROM products WHERE sku = ?', [sku]);
    if (existingProduct) {
      return res.status(400).json({
        success: false,
        message: 'SKU already exists'
      });
    }

    // Create product
    const result = await Database.run(
      'INSERT INTO products (name, sku, category_id, unit, selling_price, reorder_level, description) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, sku, category_id, unit, selling_price, reorder_level, description]
    );

    // Initialize inventory for the product
    await Database.run(
      'INSERT INTO inventory (product_id, current_stock, average_cost) VALUES (?, ?, ?)',
      [result.id, 0, 0]
    );

    // Get created product with full details
    const newProduct = await Database.get(`
      SELECT 
        p.*,
        c.name as category_name,
        i.current_stock,
        i.average_cost
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN inventory i ON p.id = i.product_id
      WHERE p.id = ?
    `, [result.id]);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: newProduct
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update product
router.put('/:id', authenticateToken, validateProduct, captureOldValues('products'), auditLogger('UPDATE', 'products'), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { name, sku, category_id, unit, selling_price, reorder_level, description } = req.body;

    // Check if product exists
    const existingProduct = await Database.get('SELECT id FROM products WHERE id = ?', [id]);
    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if SKU is taken by another product
    const skuConflict = await Database.get('SELECT id FROM products WHERE sku = ? AND id != ?', [sku, id]);
    if (skuConflict) {
      return res.status(400).json({
        success: false,
        message: 'SKU already exists'
      });
    }

    // Update product
    await Database.run(
      'UPDATE products SET name = ?, sku = ?, category_id = ?, unit = ?, selling_price = ?, reorder_level = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name, sku, category_id, unit, selling_price, reorder_level, description, id]
    );

    // Get updated product
    const updatedProduct = await Database.get(`
      SELECT 
        p.*,
        c.name as category_name,
        i.current_stock,
        i.average_cost
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN inventory i ON p.id = i.product_id
      WHERE p.id = ?
    `, [id]);

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: updatedProduct
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete product
router.delete('/:id', authenticateToken, captureOldValues('products'), auditLogger('DELETE', 'products'), async (req, res) => {
  try {
    const { id } = req.params;

    // Check if product exists
    const existingProduct = await Database.get('SELECT id FROM products WHERE id = ?', [id]);
    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if product has been used in sales or purchases
    const salesCount = await Database.get('SELECT COUNT(*) as count FROM sale_items WHERE product_id = ?', [id]);
    const purchasesCount = await Database.get('SELECT COUNT(*) as count FROM purchase_items WHERE product_id = ?', [id]);

    if (salesCount.count > 0 || purchasesCount.count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete product that has transaction history'
      });
    }

    // Delete product (inventory will be deleted automatically due to CASCADE)
    await Database.run('DELETE FROM products WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;