const express = require('express');
const { validationResult } = require('express-validator');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { validateSale } = require('../middleware/validation');
const { auditLogger, captureOldValues, logInventoryTransaction } = require('../middleware/audit');

const router = express.Router();

// Get all sales
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        s.*,
        u.username as created_by_name,
        COUNT(si.id) as item_count
      FROM sales s
      LEFT JOIN users u ON s.created_by = u.id
      LEFT JOIN sale_items si ON s.id = si.sale_id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (start_date) {
      sql += ' AND s.sale_date >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      sql += ' AND s.sale_date <= ?';
      params.push(end_date);
    }
    
    sql += ' GROUP BY s.id ORDER BY s.sale_date DESC, s.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const sales = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: sales
    });
  } catch (error) {
    console.error('Get sales error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single sale with items
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get sale details
    const sale = await Database.get(`
      SELECT 
        s.*,
        u.username as created_by_name
      FROM sales s
      LEFT JOIN users u ON s.created_by = u.id
      WHERE s.id = ?
    `, [id]);
    
    if (!sale) {
      return res.status(404).json({
        success: false,
        message: 'Sale not found'
      });
    }
    
    // Get sale items
    const items = await Database.all(`
      SELECT 
        si.*,
        p.name as product_name,
        p.sku,
        p.unit
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      WHERE si.sale_id = ?
      ORDER BY si.id
    `, [id]);
    
    sale.items = items;
    
    res.json({
      success: true,
      data: sale
    });
  } catch (error) {
    console.error('Get sale error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create new sale
router.post('/', authenticateToken, validateSale, auditLogger('CREATE', 'sales'), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { receipt_number, sale_date, items, customer_name, notes } = req.body;
    const userId = req.user.id;

    // Check if receipt number already exists
    const existingSale = await Database.get('SELECT id FROM sales WHERE receipt_number = ?', [receipt_number]);
    if (existingSale) {
      return res.status(400).json({
        success: false,
        message: 'Receipt number already exists'
      });
    }

    // Validate items and check stock availability
    let totalAmount = 0;
    let totalCost = 0;
    const validatedItems = [];

    for (const item of items) {
      // Get product and inventory info
      const productInfo = await Database.get(`
        SELECT 
          p.id,
          p.name,
          p.selling_price,
          i.current_stock,
          i.average_cost
        FROM products p
        JOIN inventory i ON p.id = i.product_id
        WHERE p.id = ?
      `, [item.product_id]);

      if (!productInfo) {
        return res.status(400).json({
          success: false,
          message: `Product with ID ${item.product_id} not found`
        });
      }

      if (productInfo.current_stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${productInfo.name}. Available: ${productInfo.current_stock}, Required: ${item.quantity}`
        });
      }

      const unitPrice = item.unit_price || productInfo.selling_price;
      const unitCost = productInfo.average_cost;
      const totalPrice = unitPrice * item.quantity;
      const itemTotalCost = unitCost * item.quantity;
      const profit = totalPrice - itemTotalCost;

      validatedItems.push({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: unitPrice,
        unit_cost: unitCost,
        total_price: totalPrice,
        total_cost: itemTotalCost,
        profit: profit
      });

      totalAmount += totalPrice;
      totalCost += itemTotalCost;
    }

    const totalProfit = totalAmount - totalCost;

    // Begin transaction
    const saleResult = await Database.run(`
      INSERT INTO sales (
        receipt_number, sale_date, total_amount, total_cost, profit, 
        customer_name, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [receipt_number, sale_date, totalAmount, totalCost, totalProfit, customer_name, notes, userId]);

    const saleId = saleResult.id;

    // Insert sale items and update inventory
    for (const item of validatedItems) {
      // Get current stock before update
      const currentInventory = await Database.get(`
        SELECT current_stock FROM inventory WHERE product_id = ?
      `, [item.product_id]);

      // Insert sale item
      await Database.run(`
        INSERT INTO sale_items (
          sale_id, product_id, quantity, unit_price, unit_cost,
          total_price, total_cost, profit
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        saleId, item.product_id, item.quantity, item.unit_price, 
        item.unit_cost, item.total_price, item.total_cost, item.profit
      ]);

      // Update inventory
      await Database.run(`
        UPDATE inventory 
        SET current_stock = current_stock - ?, last_updated = CURRENT_TIMESTAMP
        WHERE product_id = ?
      `, [item.quantity, item.product_id]);

      // Log inventory transaction
      await logInventoryTransaction(
        item.product_id,
        'OUT',
        'SALE',
        saleId,
        -item.quantity,
        item.unit_cost,
        currentInventory.current_stock,
        currentInventory.current_stock - item.quantity,
        userId,
        `Sale ${receipt_number}`
      );
    }

    // Get the created sale with full details
    const newSale = await Database.get(`
      SELECT 
        s.*,
        u.username as created_by_name
      FROM sales s
      LEFT JOIN users u ON s.created_by = u.id
      WHERE s.id = ?
    `, [saleId]);

    // Get sale items
    const saleItems = await Database.all(`
      SELECT 
        si.*,
        p.name as product_name,
        p.sku,
        p.unit
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      WHERE si.sale_id = ?
    `, [saleId]);

    newSale.items = saleItems;

    res.status(201).json({
      success: true,
      message: 'Sale recorded successfully',
      data: newSale
    });
  } catch (error) {
    console.error('Create sale error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get sales summary
router.get('/summary/daily', authenticateToken, async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];
    
    const summary = await Database.get(`
      SELECT 
        COUNT(*) as total_sales,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(total_cost), 0) as total_cost,
        COALESCE(SUM(profit), 0) as total_profit,
        COALESCE(SUM(
          CASE WHEN si.quantity THEN si.quantity ELSE 0 END
        ), 0) as total_items_sold
      FROM sales s
      LEFT JOIN sale_items si ON s.id = si.sale_id
      WHERE DATE(s.sale_date) = ?
    `, [targetDate]);
    
    res.json({
      success: true,
      data: {
        date: targetDate,
        ...summary
      }
    });
  } catch (error) {
    console.error('Get sales summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete sale (admin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    const { id } = req.params;

    // Get sale items before deletion to restore inventory
    const saleItems = await Database.all(`
      SELECT product_id, quantity FROM sale_items WHERE sale_id = ?
    `, [id]);

    if (saleItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Sale not found'
      });
    }

    // Restore inventory
    for (const item of saleItems) {
      await Database.run(`
        UPDATE inventory 
        SET current_stock = current_stock + ?, last_updated = CURRENT_TIMESTAMP
        WHERE product_id = ?
      `, [item.quantity, item.product_id]);
    }

    // Delete sale (items will be deleted automatically due to CASCADE)
    await Database.run('DELETE FROM sales WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Sale deleted successfully and inventory restored'
    });
  } catch (error) {
    console.error('Delete sale error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;