# Grocery Store Management System

A comprehensive grocery store management system built with React, Node.js, Express, and SQLite.

## Features

- **Inventory Management**: Track products, stock levels, pricing, and categories
- **Purchases**: Record stock-in from suppliers with automatic inventory updates
- **Sales**: Process customer sales with automatic stock-out and COGS tracking
- **Expenses**: Track daily operating expenses by category
- **Reports & Analytics**: Dashboard with profit calculations, stock reports, and trends
- **User Authentication**: JWT-based login for admin and staff roles

## Tech Stack

- **Frontend**: React.js with TailwindCSS
- **Backend**: Node.js with Express.js
- **Database**: SQLite (development), PostgreSQL/MySQL ready
- **Authentication**: JWT tokens
- **Charts**: Chart.js for analytics

## Project Structure

```
grocery-store-management/
├── client/                 # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/         # Route components
│   │   ├── services/      # API calls
│   │   ├── utils/         # Helper functions
│   │   └── App.js
│   ├── package.json
│   └── tailwind.config.js
├── server/                # Node.js backend
│   ├── controllers/       # Route handlers
│   ├── middleware/        # Authentication, validation
│   ├── models/           # Database models
│   ├── routes/           # API routes
│   ├── config/           # Database config
│   ├── database/         # SQLite database
│   ├── package.json
│   └── index.js
├── docs/                 # Documentation
├── package.json          # Root package.json
└── README.md
```

## Installation

1. Clone the repository
2. Install dependencies: `npm run install:all`
3. Start development servers: `npm run dev`

## Development

- Frontend runs on http://localhost:3000
- Backend API runs on http://localhost:5000
- Database file: `server/database/grocery_store.db`

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration

### Products
- `GET /api/products` - Get all products
- `POST /api/products` - Create product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Inventory
- `GET /api/inventory` - Get inventory levels
- `PUT /api/inventory/:id` - Update stock level

### Purchases
- `GET /api/purchases` - Get all purchases
- `POST /api/purchases` - Record new purchase

### Sales
- `GET /api/sales` - Get all sales
- `POST /api/sales` - Record new sale

### Expenses
- `GET /api/expenses` - Get all expenses
- `POST /api/expenses` - Record new expense

### Reports
- `GET /api/reports/daily` - Daily profit report
- `GET /api/reports/stock` - Stock report
- `GET /api/reports/best-sellers` - Best selling products

## User Roles

- **Admin**: Full access to all features
- **Staff**: Limited access (sales and purchases only)

## License

MIT License