const express = require('express');
const { validationResult } = require('express-validator');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { validateExpense } = require('../middleware/validation');

const router = express.Router();

// Get all expenses
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, category, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        e.*,
        u.username as created_by_name
      FROM expenses e
      LEFT JOIN users u ON e.created_by = u.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (start_date) {
      sql += ' AND e.expense_date >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      sql += ' AND e.expense_date <= ?';
      params.push(end_date);
    }
    
    if (category) {
      sql += ' AND e.category = ?';
      params.push(category);
    }
    
    sql += ' ORDER BY e.expense_date DESC, e.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const expenses = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: expenses
    });
  } catch (error) {
    console.error('Get expenses error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create new expense
router.post('/', authenticateToken, validateExpense, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { category, description, amount, expense_date, receipt_number, notes } = req.body;
    const userId = req.user.id;

    const result = await Database.run(`
      INSERT INTO expenses (category, description, amount, expense_date, receipt_number, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [category, description, amount, expense_date, receipt_number, notes, userId]);

    const newExpense = await Database.get(`
      SELECT 
        e.*,
        u.username as created_by_name
      FROM expenses e
      LEFT JOIN users u ON e.created_by = u.id
      WHERE e.id = ?
    `, [result.id]);

    res.status(201).json({
      success: true,
      message: 'Expense recorded successfully',
      data: newExpense
    });
  } catch (error) {
    console.error('Create expense error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get expense categories
router.get('/categories', authenticateToken, async (req, res) => {
  try {
    const categories = await Database.all(`
      SELECT 
        category,
        COUNT(*) as count,
        SUM(amount) as total_amount
      FROM expenses
      GROUP BY category
      ORDER BY total_amount DESC
    `);
    
    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Get expense categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;