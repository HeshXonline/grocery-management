import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

class ApiService {
  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          // Token expired or invalid
          localStorage.removeItem('token');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  setAuthToken(token) {
    if (token) {
      this.api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete this.api.defaults.headers.common['Authorization'];
    }
  }

  // Authentication
  async login(username, password) {
    const response = await this.api.post('/auth/login', { username, password });
    return response.data;
  }

  async getCurrentUser() {
    const response = await this.api.get('/auth/profile');
    return response.data;
  }

  // Products
  async getProducts(params = {}) {
    const response = await this.api.get('/products', { params });
    return response.data;
  }

  async getProduct(id) {
    const response = await this.api.get(`/products/${id}`);
    return response.data;
  }

  async createProduct(productData) {
    const response = await this.api.post('/products', productData);
    return response.data;
  }

  async updateProduct(id, productData) {
    const response = await this.api.put(`/products/${id}`, productData);
    return response.data;
  }

  async deleteProduct(id) {
    const response = await this.api.delete(`/products/${id}`);
    return response.data;
  }

  // Categories
  async getCategories() {
    const response = await this.api.get('/categories');
    return response.data;
  }

  async createCategory(categoryData) {
    const response = await this.api.post('/categories', categoryData);
    return response.data;
  }

  // Suppliers
  async getSuppliers() {
    const response = await this.api.get('/suppliers');
    return response.data;
  }

  async createSupplier(supplierData) {
    const response = await this.api.post('/suppliers', supplierData);
    return response.data;
  }

  // Inventory
  async getInventory(params = {}) {
    const response = await this.api.get('/inventory', { params });
    return response.data;
  }

  async updateInventory(productId, inventoryData) {
    const response = await this.api.put(`/inventory/${productId}`, inventoryData);
    return response.data;
  }

  async getInventorySummary() {
    const response = await this.api.get('/inventory/summary');
    return response.data;
  }

  // Sales
  async getSales(params = {}) {
    const response = await this.api.get('/sales', { params });
    return response.data;
  }

  async getSale(id) {
    const response = await this.api.get(`/sales/${id}`);
    return response.data;
  }

  async createSale(saleData) {
    const response = await this.api.post('/sales', saleData);
    return response.data;
  }

  async deleteSale(id) {
    const response = await this.api.delete(`/sales/${id}`);
    return response.data;
  }

  async getSalesSummary(params = {}) {
    const response = await this.api.get('/sales/summary/daily', { params });
    return response.data;
  }

  // Purchases
  async getPurchases(params = {}) {
    const response = await this.api.get('/purchases', { params });
    return response.data;
  }

  async createPurchase(purchaseData) {
    const response = await this.api.post('/purchases', purchaseData);
    return response.data;
  }

  // Expenses
  async getExpenses(params = {}) {
    const response = await this.api.get('/expenses', { params });
    return response.data;
  }

  async createExpense(expenseData) {
    const response = await this.api.post('/expenses', expenseData);
    return response.data;
  }

  async getExpenseCategories() {
    const response = await this.api.get('/expenses/categories');
    return response.data;
  }

  // Reports
  async getDailyReport(params = {}) {
    const response = await this.api.get('/reports/daily', { params });
    return response.data;
  }

  async getStockReport() {
    const response = await this.api.get('/reports/stock');
    return response.data;
  }

  async getBestSellers(params = {}) {
    const response = await this.api.get('/reports/best-sellers', { params });
    return response.data;
  }

  async getDashboardData() {
    const response = await this.api.get('/reports/dashboard');
    return response.data;
  }
}

export const apiService = new ApiService();