const { body } = require('express-validator');

const validateProduct = [
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('sku').trim().notEmpty().withMessage('SKU is required'),
  body('selling_price').isFloat({ min: 0 }).withMessage('Selling price must be a positive number'),
  body('unit').trim().notEmpty().withMessage('Unit is required'),
  body('reorder_level').optional().isInt({ min: 0 }).withMessage('Reorder level must be a non-negative integer')
];

const validatePurchase = [
  body('supplier_id').isInt({ min: 1 }).withMessage('Valid supplier ID is required'),
  body('purchase_date').isISO8601().withMessage('Valid purchase date is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('items.*.unit_cost').isFloat({ min: 0 }).withMessage('Unit cost must be a positive number')
];

const validateSale = [
  body('receipt_number').trim().notEmpty().withMessage('Receipt number is required'),
  body('sale_date').isISO8601().withMessage('Valid sale date is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('items.*.unit_price').isFloat({ min: 0 }).withMessage('Unit price must be a positive number')
];

const validateExpense = [
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('expense_date').isISO8601().withMessage('Valid expense date is required')
];

const validateUser = [
  body('username').trim().isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['admin', 'staff']).withMessage('Role must be admin or staff')
];

const validateLogin = [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required')
];

module.exports = {
  validateProduct,
  validatePurchase,
  validateSale,
  validateExpense,
  validateUser,
  validateLogin
};