const express = require('express');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all suppliers
router.get('/', authenticateToken, async (req, res) => {
  try {
    const suppliers = await Database.all(`
      SELECT 
        s.*,
        COUNT(p.id) as purchase_count,
        COALESCE(SUM(p.total_amount), 0) as total_purchases
      FROM suppliers s
      LEFT JOIN purchases p ON s.id = p.supplier_id
      GROUP BY s.id
      ORDER BY s.name
    `);
    
    res.json({
      success: true,
      data: suppliers
    });
  } catch (error) {
    console.error('Get suppliers error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create new supplier
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, contact_person, phone, email, address } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Supplier name is required'
      });
    }

    const result = await Database.run(
      'INSERT INTO suppliers (name, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), contact_person, phone, email, address]
    );

    const newSupplier = await Database.get('SELECT * FROM suppliers WHERE id = ?', [result.id]);

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: newSupplier
    });
  } catch (error) {
    console.error('Create supplier error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;