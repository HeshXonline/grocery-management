const express = require('express');
const { validationResult } = require('express-validator');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { validatePurchase } = require('../middleware/validation');
const { auditLogger, captureOldValues, logInventoryTransaction } = require('../middleware/audit');

const router = express.Router();

// Get all purchases
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, supplier_id, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        p.*,
        s.name as supplier_name,
        u.username as created_by_name,
        COUNT(pi.id) as item_count
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN purchase_items pi ON p.id = pi.purchase_id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (start_date) {
      sql += ' AND p.purchase_date >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      sql += ' AND p.purchase_date <= ?';
      params.push(end_date);
    }
    
    if (supplier_id) {
      sql += ' AND p.supplier_id = ?';
      params.push(supplier_id);
    }
    
    sql += ' GROUP BY p.id ORDER BY p.purchase_date DESC, p.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const purchases = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: purchases
    });
  } catch (error) {
    console.error('Get purchases error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create new purchase
router.post('/', authenticateToken, validatePurchase, auditLogger('CREATE', 'purchases'), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { supplier_id, invoice_number, purchase_date, items, notes } = req.body;
    const userId = req.user.id;

    // Calculate total amount
    let totalAmount = 0;
    const validatedItems = [];

    for (const item of items) {
      const totalCost = item.unit_cost * item.quantity;
      validatedItems.push({
        ...item,
        total_cost: totalCost
      });
      totalAmount += totalCost;
    }

    // Create purchase
    const purchaseResult = await Database.run(`
      INSERT INTO purchases (
        supplier_id, invoice_number, purchase_date, total_amount, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?)
    `, [supplier_id, invoice_number, purchase_date, totalAmount, notes, userId]);

    const purchaseId = purchaseResult.id;

    // Insert purchase items and update inventory
    for (const item of validatedItems) {
      // Insert purchase item
      await Database.run(`
        INSERT INTO purchase_items (
          purchase_id, product_id, quantity, unit_cost, total_cost
        ) VALUES (?, ?, ?, ?, ?)
      `, [purchaseId, item.product_id, item.quantity, item.unit_cost, item.total_cost]);

      // Get current inventory
      const currentInventory = await Database.get(`
        SELECT current_stock, average_cost FROM inventory WHERE product_id = ?
      `, [item.product_id]);

      if (currentInventory) {
        // Calculate new average cost using weighted average
        const currentStock = currentInventory.current_stock;
        const currentAvgCost = currentInventory.average_cost;
        const newStock = currentStock + item.quantity;
        
        let newAvgCost = item.unit_cost;
        if (currentStock > 0) {
          const totalCurrentValue = currentStock * currentAvgCost;
          const totalNewValue = item.quantity * item.unit_cost;
          newAvgCost = (totalCurrentValue + totalNewValue) / newStock;
        }

        // Update inventory
        await Database.run(`
          UPDATE inventory 
          SET current_stock = ?, average_cost = ?, last_updated = CURRENT_TIMESTAMP
          WHERE product_id = ?
        `, [newStock, newAvgCost, item.product_id]);

        // Log inventory transaction
        await logInventoryTransaction(
          item.product_id,
          'IN',
          'PURCHASE',
          purchaseId,
          item.quantity,
          item.unit_cost,
          currentStock,
          newStock,
          userId,
          `Purchase ${invoice_number}`
        );
      }
    }

    // Get the created purchase with full details
    const newPurchase = await Database.get(`
      SELECT 
        p.*,
        s.name as supplier_name,
        u.username as created_by_name
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.id = ?
    `, [purchaseId]);

    res.status(201).json({
      success: true,
      message: 'Purchase recorded successfully',
      data: newPurchase
    });
  } catch (error) {
    console.error('Create purchase error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;