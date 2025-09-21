const Database = require('../config/database');

// Audit middleware to log user actions
const auditLogger = (action, tableName) => {
  return async (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      // Only log successful operations (2xx status codes)
      if (res.statusCode >= 200 && res.statusCode < 300) {
        setImmediate(async () => {
          try {
            const user = req.user;
            if (!user) return;

            const recordId = extractRecordId(req, JSON.parse(data));
            const oldValues = req.auditOldValues ? JSON.stringify(req.auditOldValues) : null;
            const newValues = extractNewValues(req, JSON.parse(data));

            await Database.run(`
              INSERT INTO audit_trail (
                user_id, action, table_name, record_id, old_values, new_values, 
                ip_address, user_agent
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              user.id,
              action,
              tableName,
              recordId,
              oldValues,
              newValues,
              req.ip || req.connection.remoteAddress,
              req.get('User-Agent')
            ]);
          } catch (error) {
            console.error('Audit logging error:', error);
          }
        });
      }
      
      originalSend.call(this, data);
    };

    next();
  };
};

// Log inventory transactions
const logInventoryTransaction = async (productId, transactionType, referenceType, referenceId, quantityChange, unitCost, stockBefore, stockAfter, userId, notes = null) => {
  try {
    await Database.run(`
      INSERT INTO inventory_transactions (
        product_id, transaction_type, reference_type, reference_id, 
        quantity_change, unit_cost, stock_before, stock_after, 
        notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      productId, transactionType, referenceType, referenceId,
      quantityChange, unitCost, stockBefore, stockAfter,
      notes, userId
    ]);
  } catch (error) {
    console.error('Inventory transaction logging error:', error);
  }
};

// Helper functions
function extractRecordId(req, responseData) {
  // Try to get ID from different sources
  if (req.params && req.params.id) return parseInt(req.params.id);
  if (responseData && responseData.data && responseData.data.id) return responseData.data.id;
  if (req.body && req.body.id) return req.body.id;
  return null;
}

function extractNewValues(req, responseData) {
  if (req.method === 'POST' || req.method === 'PUT') {
    return JSON.stringify(req.body);
  }
  return null;
}

// Middleware to capture old values before updates/deletes
const captureOldValues = (tableName, idField = 'id') => {
  return async (req, res, next) => {
    if (req.method === 'PUT' || req.method === 'DELETE') {
      try {
        const id = req.params[idField] || req.params.id;
        if (id) {
          const oldRecord = await Database.get(`SELECT * FROM ${tableName} WHERE ${idField} = ?`, [id]);
          req.auditOldValues = oldRecord;
        }
      } catch (error) {
        console.error('Error capturing old values:', error);
      }
    }
    next();
  };
};

// Permission checking middleware
const requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      // Admin users have all permissions
      if (user.role === 'admin') {
        return next();
      }

      // Check if user has specific permission
      const hasPermission = await Database.get(`
        SELECT 1 FROM user_permissions 
        WHERE user_id = ? AND permission = ?
      `, [user.id, permission]);

      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: `Permission '${permission}' required`
        });
      }

      next();
    } catch (error) {
      console.error('Permission check error:', error);
      res.status(500).json({
        success: false,
        message: 'Permission check failed'
      });
    }
  };
};

// Session tracking
const trackSession = async (userId, tokenHash, ipAddress, userAgent, expiresAt) => {
  try {
    await Database.run(`
      INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `, [userId, tokenHash, ipAddress, userAgent, expiresAt]);
  } catch (error) {
    console.error('Session tracking error:', error);
  }
};

// Invalidate session
const invalidateSession = async (tokenHash) => {
  try {
    await Database.run(`
      UPDATE user_sessions SET is_active = FALSE WHERE token_hash = ?
    `, [tokenHash]);
  } catch (error) {
    console.error('Session invalidation error:', error);
  }
};

module.exports = {
  auditLogger,
  logInventoryTransaction,
  captureOldValues,
  requirePermission,
  trackSession,
  invalidateSession
};