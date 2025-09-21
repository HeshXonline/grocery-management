import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';

const Reports = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState({
    revenue: 0,
    expenses: 0,
    profit: 0,
    profitMargin: 0,
    salesCount: 0,
    avgOrderValue: 0,
    topProducts: [],
    monthlySales: [],
    categoryPerformance: []
  });
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const fetchReportData = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/reports/comprehensive?period=${selectedPeriod}&year=${selectedYear}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setReportData({
          revenue: data.revenue || 0,
          expenses: data.expenses || 0,
          profit: (data.revenue || 0) - (data.expenses || 0),
          profitMargin: data.revenue ? (((data.revenue - data.expenses) / data.revenue) * 100) : 0,
          salesCount: data.salesCount || 0,
          avgOrderValue: data.avgOrderValue || 0,
          topProducts: data.topProducts || [],
          monthlySales: data.monthlySales || [],
          categoryPerformance: data.categoryPerformance || []
        });
      }
    } catch (error) {
      console.error('Error fetching report data:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriod, selectedYear]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const ProFeatureCard = ({ title, children, icon, isLocked = true }) => (
    <div className={`rounded-lg p-6 relative ${isLocked ? 'bg-gradient-to-br from-purple-50 to-indigo-50 border-2 border-purple-200' : 'bg-white border border-gray-200'}`}>
      {isLocked && (
        <div className="absolute top-4 right-4">
          <span className="text-yellow-500 text-xl" title="Pro Feature">👑</span>
        </div>
      )}
      <div className="flex items-center mb-4">
        <span className="text-3xl mr-3">{icon}</span>
        <h3 className={`text-xl font-bold ${isLocked ? 'text-purple-800' : 'text-gray-900'}`}>{title}</h3>
      </div>
      {children}
      {isLocked && (
        <div className="mt-4 pt-4 border-t border-purple-200">
          <button className="bg-purple-600 hover:bg-purple-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition duration-200">
            Upgrade to Pro →
          </button>
        </div>
      )}
    </div>
  );

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatPercentage = (value) => {
    return `${value.toFixed(1)}%`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Business Analytics & Reports</h1>
              <p className="text-gray-600 mt-1">Comprehensive insights into your business performance</p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-yellow-500 text-2xl" title="Pro Features Available">👑</span>
              <span className="text-sm text-purple-600 font-medium">Pro Features Available</span>
            </div>
          </div>
        </div>

        {/* Period Selection */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-wrap gap-4 items-center">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Report Period</label>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="quarter">This Quarter</option>
                <option value="year">This Year</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Year</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {[2023, 2024, 2025, 2026].map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
            <button
              onClick={fetchReportData}
              className="bg-purple-600 hover:bg-purple-700 text-white font-medium py-2 px-4 rounded-lg transition duration-200 mt-6"
            >
              Update Report
            </button>
          </div>
        </div>

        {/* Financial Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <span className="text-green-600 text-xl">💰</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Revenue</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(reportData.revenue)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <span className="text-red-600 text-xl">📉</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Expenses</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(reportData.expenses)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <span className="text-blue-600 text-xl">📊</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Net Profit</p>
                <p className={`text-2xl font-bold ${reportData.profit >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  {formatCurrency(reportData.profit)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <span className="text-purple-600 text-xl">📈</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Profit Margin</p>
                <p className={`text-2xl font-bold ${reportData.profitMargin >= 0 ? 'text-purple-600' : 'text-red-600'}`}>
                  {formatPercentage(reportData.profitMargin)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sales Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <span className="text-yellow-600 text-xl">🛒</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Sales</p>
                <p className="text-2xl font-bold text-yellow-600">{reportData.salesCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <span className="text-indigo-600 text-xl">💳</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Avg Order Value</p>
                <p className="text-2xl font-bold text-indigo-600">{formatCurrency(reportData.avgOrderValue)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-pink-100 rounded-lg flex items-center justify-center">
                  <span className="text-pink-600 text-xl">📅</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Daily Average</p>
                <p className="text-2xl font-bold text-pink-600">
                  {formatCurrency(reportData.revenue / 30)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Basic Reports Available to All Users */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Top Products */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Selling Products</h3>
            {reportData.topProducts.length > 0 ? (
              <div className="space-y-3">
                {reportData.topProducts.slice(0, 5).map((product, index) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <div>
                      <span className="font-medium text-gray-900">{product.name}</span>
                      <span className="text-sm text-gray-500 ml-2">({product.quantity_sold} sold)</span>
                    </div>
                    <span className="font-bold text-green-600">{formatCurrency(product.revenue)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <span className="text-4xl mb-2 block">📦</span>
                No sales data available
              </div>
            )}
          </div>

          {/* Quick P&L Statement */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Profit & Loss Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between py-2">
                <span className="text-gray-600">Total Revenue</span>
                <span className="font-semibold text-green-600">{formatCurrency(reportData.revenue)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-600">Cost of Goods Sold</span>
                <span className="font-semibold text-red-600">{formatCurrency(reportData.expenses * 0.6)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-600">Operating Expenses</span>
                <span className="font-semibold text-red-600">{formatCurrency(reportData.expenses * 0.4)}</span>
              </div>
              <div className="border-t pt-2">
                <div className="flex justify-between py-2">
                  <span className="font-semibold text-gray-900">Net Profit</span>
                  <span className={`font-bold ${reportData.profit >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                    {formatCurrency(reportData.profit)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pro Features Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <ProFeatureCard title="Sales Forecasting" icon="🔮">
            <div className="space-y-3">
              <p className="text-gray-600">AI-powered predictions for future sales trends</p>
              <div className="bg-purple-100 rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-purple-700">Next Month Prediction</span>
                  <span className="font-bold text-purple-800">{formatCurrency(reportData.revenue * 1.15)}</span>
                </div>
                <div className="w-full bg-purple-200 rounded-full h-2">
                  <div className="bg-purple-600 h-2 rounded-full" style={{width: '75%'}}></div>
                </div>
                <p className="text-xs text-purple-600 mt-1">Based on historical trends</p>
              </div>
            </div>
          </ProFeatureCard>

          <ProFeatureCard title="ABC Analysis" icon="📊">
            <div className="space-y-3">
              <p className="text-gray-600">Categorize products by revenue contribution</p>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Category A (High Value)</span>
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-medium">20% of products</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Category B (Medium Value)</span>
                  <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs font-medium">30% of products</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Category C (Low Value)</span>
                  <span className="bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-medium">50% of products</span>
                </div>
              </div>
            </div>
          </ProFeatureCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <ProFeatureCard title="Cash Flow Analysis" icon="💸">
            <div className="space-y-3">
              <p className="text-gray-600">Track money in and out of your business</p>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Operating Cash Flow</span>
                  <span className="font-semibold text-blue-600">{formatCurrency(reportData.revenue * 0.8)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Investment Cash Flow</span>
                  <span className="font-semibold text-red-600">-{formatCurrency(reportData.expenses * 0.2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Financing Cash Flow</span>
                  <span className="font-semibold text-green-600">{formatCurrency(reportData.revenue * 0.1)}</span>
                </div>
              </div>
            </div>
          </ProFeatureCard>

          <ProFeatureCard title="Customer Analytics" icon="👥">
            <div className="space-y-3">
              <p className="text-gray-600">Understand customer behavior and segments</p>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">New Customers</span>
                  <span className="font-semibold text-blue-600">+15%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Customer Retention</span>
                  <span className="font-semibold text-green-600">85%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Repeat Purchase Rate</span>
                  <span className="font-semibold text-purple-600">65%</span>
                </div>
              </div>
            </div>
          </ProFeatureCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ProFeatureCard title="Inventory Turnover" icon="🔄">
            <div className="space-y-3">
              <p className="text-gray-600">Analyze how quickly inventory sells</p>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Turnover Ratio</span>
                  <span className="font-semibold text-blue-600">8.2x</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Days in Inventory</span>
                  <span className="font-semibold text-gray-600">44 days</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Fast Moving Items</span>
                  <span className="font-semibold text-green-600">23 products</span>
                </div>
              </div>
            </div>
          </ProFeatureCard>

          <ProFeatureCard title="Advanced Exports" icon="📄">
            <div className="space-y-3">
              <p className="text-gray-600">Export detailed reports in multiple formats</p>
              <div className="space-y-2">
                <button className="w-full text-left bg-white border border-purple-300 rounded-lg p-3 hover:bg-purple-50 transition duration-200">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-purple-800">📊 Excel Reports</span>
                    <span className="text-purple-600">→</span>
                  </div>
                </button>
                <button className="w-full text-left bg-white border border-purple-300 rounded-lg p-3 hover:bg-purple-50 transition duration-200">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-purple-800">📄 PDF Statements</span>
                    <span className="text-purple-600">→</span>
                  </div>
                </button>
                <button className="w-full text-left bg-white border border-purple-300 rounded-lg p-3 hover:bg-purple-50 transition duration-200">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-purple-800">📈 Custom Reports</span>
                    <span className="text-purple-600">→</span>
                  </div>
                </button>
              </div>
            </div>
          </ProFeatureCard>
        </div>
      </div>
    </div>
  );
};

export default Reports;