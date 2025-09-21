import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';

const Sales = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastSale, setLastSale] = useState(null);
  const [salesStats, setSalesStats] = useState({
    todaysSales: 0,
    todaysTransactions: 0,
    averageTicket: 0,
    totalRevenue: 0
  });

  const categories = ['Electronics', 'Groceries', 'Clothing', 'Books', 'Home & Garden', 'Sports', 'Health & Beauty'];
  const paymentMethods = [
    { value: 'cash', label: 'Cash', icon: '💵' },
    { value: 'card', label: 'Credit/Debit Card', icon: '💳' },
    { value: 'digital', label: 'Digital Wallet', icon: '📱' },
    { value: 'check', label: 'Check', icon: '📄' }
  ];

  const fetchProducts = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/products', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSalesStats = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/reports/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setSalesStats({
          todaysSales: data.totalSales || 0,
          todaysTransactions: data.totalTransactions || 0,
          averageTicket: data.averageTicket || 0,
          totalRevenue: data.totalRevenue || 0
        });
      }
    } catch (error) {
      console.error('Error fetching sales stats:', error);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchSalesStats();
  }, [fetchProducts, fetchSalesStats]);

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    
    if (existingItem) {
      if (existingItem.quantity < product.quantity) {
        setCart(cart.map(item => 
          item.id === product.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ));
      } else {
        alert('Insufficient stock available');
      }
    } else {
      if (product.quantity > 0) {
        setCart([...cart, { ...product, quantity: 1 }]);
      } else {
        alert('Product out of stock');
      }
    }
  };

  const updateCartQuantity = (productId, newQuantity) => {
    if (newQuantity === 0) {
      setCart(cart.filter(item => item.id !== productId));
    } else {
      const product = products.find(p => p.id === productId);
      if (product && newQuantity <= product.quantity) {
        setCart(cart.map(item => 
          item.id === productId 
            ? { ...item, quantity: newQuantity }
            : item
        ));
      } else {
        alert('Insufficient stock available');
      }
    }
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getCartItemCount = () => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  };

  const processSale = async () => {
    if (cart.length === 0) {
      alert('Cart is empty');
      return;
    }

    if (paymentMethod !== 'cash' && paymentMethod !== 'card') {
      alert('Please select a valid payment method');
      return;
    }

    const total = getCartTotal();
    if (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < total)) {
      alert('Insufficient amount received');
      return;
    }

    setProcessing(true);

    try {
      const token = localStorage.getItem('token');
      const saleData = {
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity,
          unit_price: item.price
        })),
        payment_method: paymentMethod,
        customer_name: customerName || 'Walk-in Customer',
        amount_received: paymentMethod === 'cash' ? parseFloat(amountReceived) : total
      };

      const response = await fetch('http://localhost:5000/api/sales', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(saleData)
      });

      if (response.ok) {
        const sale = await response.json();
        setLastSale({
          ...sale,
          items: cart,
          change: paymentMethod === 'cash' ? parseFloat(amountReceived) - total : 0
        });
        
        // Clear cart and form
        setCart([]);
        setAmountReceived('');
        setCustomerName('');
        setShowReceipt(true);
        
        // Refresh products and stats
        fetchProducts();
        fetchSalesStats();
        
        alert('Sale completed successfully!');
      } else {
        alert('Failed to process sale');
      }
    } catch (error) {
      console.error('Error processing sale:', error);
      alert('Error processing sale');
    } finally {
      setProcessing(false);
    }
  };

  const filteredProducts = Array.isArray(products) ? products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || product.category === selectedCategory;
    const inStock = product.quantity > 0;
    
    return matchesSearch && matchesCategory && inStock;
  }) : [];

  const ProFeatureCard = ({ title, children, icon }) => (
    <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border-2 border-purple-200 rounded-lg p-4 relative">
      <div className="absolute top-2 right-2">
        <span className="text-yellow-500" title="Pro Feature">👑</span>
      </div>
      <div className="flex items-center mb-2">
        <span className="text-2xl mr-2">{icon}</span>
        <h3 className="text-lg font-semibold text-purple-800">{title}</h3>
      </div>
      {children}
      <div className="mt-3 pt-3 border-t border-purple-200">
        <button className="text-purple-600 hover:text-purple-800 text-sm font-medium">
          Upgrade to Pro →
        </button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading POS system...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Point of Sale</h1>
              <p className="text-gray-600 mt-1">Professional POS System</p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-yellow-500 text-2xl" title="Pro Features Available">👑</span>
              <span className="text-sm text-purple-600 font-medium">Pro Features Available</span>
            </div>
          </div>
        </div>

        {/* Sales Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <span className="text-green-600 font-semibold">💰</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Today's Sales</p>
                <p className="text-2xl font-bold text-green-600">${salesStats.todaysSales.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <span className="text-blue-600 font-semibold">🧾</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Transactions</p>
                <p className="text-2xl font-bold text-blue-600">{salesStats.todaysTransactions}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <span className="text-purple-600 font-semibold">📊</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Avg. Ticket</p>
                <p className="text-2xl font-bold text-purple-600">${salesStats.averageTicket.toFixed(2)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <span className="text-yellow-600 font-semibold">🎯</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                <p className="text-2xl font-bold text-yellow-600">${salesStats.totalRevenue.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Pro Features Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <ProFeatureCard title="Barcode Scanner" icon="📱">
            <p className="text-gray-600 text-sm">
              Scan product barcodes for instant addition to cart and faster checkout.
            </p>
          </ProFeatureCard>

          <ProFeatureCard title="Loyalty Program" icon="⭐">
            <p className="text-gray-600 text-sm">
              Customer rewards, points tracking, and automated discount application.
            </p>
          </ProFeatureCard>

          <ProFeatureCard title="Advanced Analytics" icon="📈">
            <p className="text-gray-600 text-sm">
              Real-time sales insights, peak hour analysis, and performance metrics.
            </p>
          </ProFeatureCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Product Selection */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Product Selection</h2>
                
                {/* Search and Filter */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <input
                    type="text"
                    placeholder="Search products..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="">All Categories</option>
                    {categories.map(category => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Product Grid */}
              <div className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-96 overflow-y-auto">
                  {filteredProducts.map(product => (
                    <div
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className="bg-gray-50 rounded-lg p-4 cursor-pointer hover:bg-gray-100 transition duration-200 border-2 border-transparent hover:border-green-300"
                    >
                      <div className="text-center">
                        <div className="text-2xl mb-2">📦</div>
                        <h3 className="font-medium text-gray-900 text-sm mb-1">{product.name}</h3>
                        <p className="text-green-600 font-bold">${product.price.toFixed(2)}</p>
                        <p className="text-xs text-gray-500">Stock: {product.quantity}</p>
                      </div>
                    </div>
                  ))}
                </div>
                
                {filteredProducts.length === 0 && (
                  <div className="text-center py-8">
                    <div className="text-gray-400 text-4xl mb-2">🔍</div>
                    <p className="text-gray-600">No products found</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cart and Checkout */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  Cart ({getCartItemCount()})
                </h2>
              </div>

              <div className="p-6">
                {/* Customer Info */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Customer Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Walk-in Customer"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                {/* Cart Items */}
                <div className="mb-4 max-h-64 overflow-y-auto">
                  {cart.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="text-gray-400 text-4xl mb-2">🛒</div>
                      <p className="text-gray-600">Cart is empty</p>
                    </div>
                  ) : (
                    cart.map(item => (
                      <div key={item.id} className="flex justify-between items-center py-2 border-b border-gray-100">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 text-sm">{item.name}</h4>
                          <p className="text-green-600 font-bold">${item.price.toFixed(2)}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                            className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center hover:bg-gray-300"
                          >
                            -
                          </button>
                          <span className="w-8 text-center">{item.quantity}</span>
                          <button
                            onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                            className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center hover:bg-gray-300"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Cart Total */}
                {cart.length > 0 && (
                  <>
                    <div className="border-t border-gray-200 pt-4 mb-4">
                      <div className="flex justify-between items-center text-lg font-bold">
                        <span>Total:</span>
                        <span className="text-green-600">${getCartTotal().toFixed(2)}</span>
                      </div>
                    </div>

                    {/* Payment Method */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Payment Method
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {paymentMethods.map(method => (
                          <button
                            key={method.value}
                            onClick={() => setPaymentMethod(method.value)}
                            className={`p-3 rounded-lg border-2 transition duration-200 ${
                              paymentMethod === method.value
                                ? 'border-green-500 bg-green-50 text-green-700'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className="text-center">
                              <div className="text-xl mb-1">{method.icon}</div>
                              <div className="text-xs font-medium">{method.label}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Cash Payment Input */}
                    {paymentMethod === 'cash' && (
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Amount Received
                        </label>
                        <input
                          type="number"
                          value={amountReceived}
                          onChange={(e) => setAmountReceived(e.target.value)}
                          placeholder="0.00"
                          step="0.01"
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        />
                        {amountReceived && parseFloat(amountReceived) >= getCartTotal() && (
                          <p className="text-sm text-green-600 mt-1">
                            Change: ${(parseFloat(amountReceived) - getCartTotal()).toFixed(2)}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Checkout Button */}
                    <button
                      onClick={processSale}
                      disabled={processing || (paymentMethod === 'cash' && (!amountReceived || parseFloat(amountReceived) < getCartTotal()))}
                      className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition duration-200"
                    >
                      {processing ? 'Processing...' : 'Complete Sale'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Receipt Modal */}
        {showReceipt && lastSale && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <h3 className="text-lg font-medium text-gray-900 mb-4 text-center">Receipt</h3>
                
                <div className="text-center mb-4">
                  <h4 className="font-bold">Grocery Store Management</h4>
                  <p className="text-sm text-gray-600">Transaction #{lastSale.id}</p>
                  <p className="text-sm text-gray-600">{new Date().toLocaleString()}</p>
                </div>

                <div className="border-t border-b border-gray-200 py-4 mb-4">
                  {lastSale.items.map(item => (
                    <div key={item.id} className="flex justify-between py-1">
                      <span className="text-sm">{item.name} x{item.quantity}</span>
                      <span className="text-sm">${(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="mb-4">
                  <div className="flex justify-between font-bold">
                    <span>Total:</span>
                    <span>${getCartTotal().toFixed(2)}</span>
                  </div>
                  {lastSale.change > 0 && (
                    <div className="flex justify-between">
                      <span>Change:</span>
                      <span>${lastSale.change.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="text-center text-sm text-gray-600 mb-4">
                  <p>Customer: {lastSale.customer_name || 'Walk-in Customer'}</p>
                  <p>Payment: {paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1)}</p>
                </div>

                <div className="flex justify-center space-x-3">
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Print Receipt
                  </button>
                  <button
                    onClick={() => setShowReceipt(false)}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Sales;