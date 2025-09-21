const express = require('express');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { requirePermission } = require('../middleware/audit');

const router = express.Router();

// Get audit trail logs
router.get('/', authenticateToken, requirePermission('view_audit_trail'), async (req, res) => {
  try {
    const { 
      table_name, 
      action, 
      user_id, 
      start_date, 
      end_date, 
      limit = 50, 
      offset = 0 
    } = req.query;
    
    let sql = `
      SELECT 
        at.*,
        u.username as user_name
      FROM audit_trail at
      LEFT JOIN users u ON at.user_id = u.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (table_name) {
      sql += ' AND at.table_name = ?';
      params.push(table_name);
    }
    
    if (action) {
      sql += ' AND at.action = ?';
      params.push(action);
    }
    
    if (user_id) {
      sql += ' AND at.user_id = ?';
      params.push(user_id);
    }
    
    if (start_date) {
      sql += ' AND at.created_at >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      sql += ' AND at.created_at <= ?';
      params.push(end_date);
    }
    
    sql += ' ORDER BY at.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const auditLogs = await Database.all(sql, params);
    
    // Get total count
    let countSql = `
      SELECT COUNT(*) as total
      FROM audit_trail at
      WHERE 1=1
    `;
    
    const countParams = [];
    let paramIndex = 0;
    
    if (table_name) {
      countSql += ' AND at.table_name = ?';
      countParams.push(params[paramIndex++]);
    }
    
    if (action) {
      countSql += ' AND at.action = ?';
      countParams.push(params[paramIndex++]);
    }
    
    if (user_id) {
      countSql += ' AND at.user_id = ?';
      countParams.push(params[paramIndex++]);
    }
    
    if (start_date) {
      countSql += ' AND at.created_at >= ?';
      countParams.push(params[paramIndex++]);
    }
    
    if (end_date) {
      countSql += ' AND at.created_at <= ?';
      countParams.push(params[paramIndex++]);
    }
    
    const countResult = await Database.get(countSql, countParams);
    
    res.json({
      success: true,
      data: {
        logs: auditLogs,
        total: countResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get audit trail error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get inventory transactions
router.get('/inventory-transactions', authenticateToken, requirePermission('view_inventory_transactions'), async (req, res) => {
  try {
    const { 
      product_id, 
      transaction_type, 
      reference_type, 
      start_date, 
      end_date, 
      limit = 50, 
      offset = 0 
    } = req.query;
    
    let sql = `
      SELECT 
        it.*,
        p.name as product_name,
        p.sku,
        u.username as created_by_name
      FROM inventory_transactions it
      LEFT JOIN products p ON it.product_id = p.id
      LEFT JOIN users u ON it.created_by = u.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (product_id) {
      sql += ' AND it.product_id = ?';
      params.push(product_id);
    }
    
    if (transaction_type) {
      sql += ' AND it.transaction_type = ?';
      params.push(transaction_type);
    }
    
    if (reference_type) {
      sql += ' AND it.reference_type = ?';
      params.push(reference_type);
    }
    
    if (start_date) {
      sql += ' AND it.created_at >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      sql += ' AND it.created_at <= ?';
      params.push(end_date);
    }
    
    sql += ' ORDER BY it.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const transactions = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error('Get inventory transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get user sessions
router.get('/sessions', authenticateToken, requirePermission('view_user_sessions'), async (req, res) => {
  try {
    const { user_id, is_active, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT 
        us.*,
        u.username as user_name
      FROM user_sessions us
      LEFT JOIN users u ON us.user_id = u.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (user_id) {
      sql += ' AND us.user_id = ?';
      params.push(user_id);
    }
    
    if (is_active !== undefined) {
      sql += ' AND us.is_active = ?';
      params.push(is_active === 'true' ? 1 : 0);
    }
    
    sql += ' ORDER BY us.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const sessions = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: sessions
    });
  } catch (error) {
    console.error('Get user sessions error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get audit trail summary/statistics
router.get('/summary', authenticateToken, requirePermission('view_audit_trail'), async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    let dateFilter = '';
    const params = [];
    
    if (start_date && end_date) {
      dateFilter = ' AND created_at BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }
    
    // Actions by type
    const actionStats = await Database.all(`
      SELECT action, COUNT(*) as count
      FROM audit_trail
      WHERE 1=1 ${dateFilter}
      GROUP BY action
      ORDER BY count DESC
    `, params);
    
    // Actions by table
    const tableStats = await Database.all(`
      SELECT table_name, COUNT(*) as count
      FROM audit_trail
      WHERE 1=1 ${dateFilter}
      GROUP BY table_name
      ORDER BY count DESC
    `, params);
    
    // Actions by user
    const userStats = await Database.all(`
      SELECT 
        at.user_id,
        u.username,
        COUNT(*) as count
      FROM audit_trail at
      LEFT JOIN users u ON at.user_id = u.id
      WHERE 1=1 ${dateFilter}
      GROUP BY at.user_id, u.username
      ORDER BY count DESC
      LIMIT 10
    `, params);
    
    // Inventory transaction summary
    const inventoryStats = await Database.all(`
      SELECT 
        transaction_type,
        reference_type,
        COUNT(*) as count,
        SUM(ABS(quantity_change)) as total_quantity
      FROM inventory_transactions
      WHERE 1=1 ${dateFilter}
      GROUP BY transaction_type, reference_type
      ORDER BY count DESC
    `, params);
    
    res.json({
      success: true,
      data: {
        actionStats,
        tableStats,
        userStats,
        inventoryStats
      }
    });
  } catch (error) {
    console.error('Get audit summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;