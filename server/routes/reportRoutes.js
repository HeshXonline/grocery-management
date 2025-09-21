const express = require('express');
const Database = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get daily profit report
router.get('/daily', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, limit = 30 } = req.query;
    
    let sql = `
      SELECT * FROM daily_profit
      WHERE 1=1
    `;
    
    const params = [];
    
    if (start_date) {
      sql += ' AND date >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      sql += ' AND date <= ?';
      params.push(end_date);
    }
    
    sql += ' ORDER BY date DESC LIMIT ?';
    params.push(parseInt(limit));
    
    const dailyReports = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: dailyReports
    });
  } catch (error) {
    console.error('Get daily report error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get stock report
router.get('/stock', authenticateToken, async (req, res) => {
  try {
    const stockReport = await Database.all(`
      SELECT 
        p.id,
        p.name,
        p.sku,
        c.name as category,
        i.current_stock,
        i.average_cost,
        p.selling_price,
        p.reorder_level,
        (i.current_stock * i.average_cost) as stock_value,
        (i.current_stock * p.selling_price) as potential_revenue,
        CASE WHEN i.current_stock <= p.reorder_level THEN 'Low Stock' 
             WHEN i.current_stock = 0 THEN 'Out of Stock'
             ELSE 'In Stock' END as stock_status
      FROM products p
      JOIN inventory i ON p.id = i.product_id
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY 
        CASE WHEN i.current_stock = 0 THEN 0
             WHEN i.current_stock <= p.reorder_level THEN 1
             ELSE 2 END,
        p.name
    `);
    
    res.json({
      success: true,
      data: stockReport
    });
  } catch (error) {
    console.error('Get stock report error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get best-selling products
router.get('/best-sellers', authenticateToken, async (req, res) => {
  try {
    const { limit = 10, start_date, end_date } = req.query;
    
    let sql = `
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
      JOIN sale_items si ON p.id = si.product_id
      JOIN sales s ON si.sale_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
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
    
    sql += `
      GROUP BY p.id, p.name, p.sku, c.name
      ORDER BY total_quantity_sold DESC
      LIMIT ?
    `;
    params.push(parseInt(limit));
    
    const bestSellers = await Database.all(sql, params);
    
    res.json({
      success: true,
      data: bestSellers
    });
  } catch (error) {
    console.error('Get best sellers error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get dashboard summary
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // Today's sales summary
    const todaySales = await Database.get(`
      SELECT 
        COUNT(*) as total_sales,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(profit), 0) as gross_profit
      FROM sales
      WHERE DATE(sale_date) = ?
    `, [today]);

    // Today's expenses
    const todayExpenses = await Database.get(`
      SELECT COALESCE(SUM(amount), 0) as total_expenses
      FROM expenses
      WHERE DATE(expense_date) = ?
    `, [today]);

    // Inventory summary
    const inventorySummary = await Database.get(`
      SELECT 
        COUNT(*) as total_products,
        SUM(current_stock) as total_stock_units,
        SUM(current_stock * average_cost) as total_stock_value,
        COUNT(CASE WHEN current_stock <= p.reorder_level THEN 1 END) as low_stock_count,
        COUNT(CASE WHEN current_stock = 0 THEN 1 END) as out_of_stock_count
      FROM inventory i
      JOIN products p ON i.product_id = p.id
    `);

    // Recent low stock items
    const lowStockItems = await Database.all(`
      SELECT 
        p.name,
        p.sku,
        i.current_stock,
        p.reorder_level
      FROM products p
      JOIN inventory i ON p.id = i.product_id
      WHERE i.current_stock <= p.reorder_level
      ORDER BY (p.reorder_level - i.current_stock) DESC
      LIMIT 5
    `);

    // Weekly sales trend (last 7 days)
    const weeklyTrend = await Database.all(`
      SELECT 
        DATE(sale_date) as date,
        COUNT(*) as sales_count,
        SUM(total_amount) as revenue,
        SUM(profit) as profit
      FROM sales
      WHERE sale_date >= DATE('now', '-7 days')
      GROUP BY DATE(sale_date)
      ORDER BY date DESC
    `);

    const netProfit = todaySales.gross_profit - todayExpenses.total_expenses;

    res.json({
      success: true,
      data: {
        today: {
          sales_count: todaySales.total_sales,
          revenue: todaySales.total_revenue,
          gross_profit: todaySales.gross_profit,
          expenses: todayExpenses.total_expenses,
          net_profit: netProfit
        },
        inventory: inventorySummary,
        low_stock_items: lowStockItems,
        weekly_trend: weeklyTrend
      }
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;