# HydroMax Shop – Database Systems CA1

## 1. Project Overview

HydroMax Shop is an e-commerce web application developed for the ST0525 Database Systems CA1 assignment.

The application allows members to browse stainless steel bottle products, write product reviews, and participate in discussions through comments and nested replies. Administrators can access a sales dashboard to analyse order information.

## 2. Technologies Used

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **Database Library:** node-postgres (`pg`)
- **Authentication:** JSON Web Tokens (JWT)
- **Password Hashing:** bcrypt
- **Environment Variables:** dotenv

## 3. Prerequisites

Install the following before running the application:

- Node.js and npm
- PostgreSQL (PostgreSQL 18 is recommended for the supplied database dump)
- PostgreSQL command-line tools (`psql` and `createdb`)

## 4. Installation

1. Download or clone the project repository.
2. Open a terminal in the project root directory.
3. Install the required dependencies:

```bash
npm install
```

## 5. Database Setup

The application uses a PostgreSQL database named `ecommerce`.

### Step 1: Create the database

Create a new, empty database:

```bash
createdb -U postgres ecommerce
```

Alternatively, create a database named `ecommerce` using pgAdmin.

### Step 2: Restore the database schema and functions

The `functions_&_stored_procedures.sql` file is a PostgreSQL SQL dump containing the database tables, constraints, sequences and functions.

Run the file using `psql`:

```bash
psql -U postgres -d ecommerce -f "functions_&_stored_procedures.sql"
```

### Step 3: Insert the sample data

Run the seed data script:

```bash
psql -U postgres -d ecommerce -f SeedData.sql
```

The seed data script inserts sample member roles, members, products, sales orders and order items.

**Important:** The supplied `functions_&_stored_procedures.sql` dump already contains the table definitions. Do not execute `CreateDbTable.sql` as an additional step in this setup process, because it creates overlapping tables.

`CreateDbTable.sql` is provided as a separate base-schema creation script. It also contains DROP TABLE statements, so use it only when intentionally recreating the relevant base schema.

## 6. Environment Configuration

Create a `.env` file in the project root directory.

Configure the following variables using your own PostgreSQL credentials and a private JWT secret:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgresql_password
DB_NAME=ecommerce

JWT_SECRET=your_private_jwt_secret
JWT_EXPIRES_IN=1h

PORT=3000
```

Replace the example values with the appropriate settings for your environment.

Do not share or commit your `.env` file.

## 7. Running the Application

Start the application in development mode:

```bash
npm run dev
```

Alternatively, start it normally:

```bash
npm start
```

When the server starts successfully, open:

```text
http://localhost:3000
```

The application will display the login page.

## 8. Application Features

### Member Features

- Register and log in to an account.
- Browse available products.
- Search products by name or description.
- Filter products by category.
- Sort products by price or name.
- View product details and customer reviews.
- Create reviews for products from completed orders.
- Update and delete personal reviews.
- View personal reviews.
- Navigate directly to a review's discussion.
- Create comments and nested replies.
- Delete personal comments.

### Administrator Features

- Secure administrator login.
- View sales order information.
- Filter sales data by order status, member, date range, product type, gender and age group.
- Sort sales records using supported sorting options.
- View dashboard statistics, including total orders, revenue, customers and average order value.
- Export dashboard data.

## 9. Database Functions

The application uses PostgreSQL functions to perform review, comment and sales dashboard operations.

The required review and comment functions include:

- `create_review`
- `update_review`
- `delete_review`
- `get_reviews`
- `create_comment`
- `get_comments`
- `delete_comment`

Additional functions support product review retrieval and administrator sales dashboard calculations:

- `get_product_reviews`
- `get_sale_order_summary`
- `get_sale_order_dashboard_stats`

Validation, ownership checks and relevant business rules are handled within the database functions.

## 10. Project Structure

```text
ecommerce/
│
├── config/
│   └── database.js
│
├── controllers/
│   ├── adminController.js
│   ├── authController.js
│   ├── commentController.js
│   ├── productController.js
│   └── reviewController.js
│
├── middleware/
│   └── auth.js
│
├── models/
│   ├── adminModel.js
│   ├── authModel.js
│   ├── commentModel.js
│   ├── productModel.js
│   └── reviewModel.js
│
├── public/
│   ├── admin/
│   ├── auth/
│   ├── product/
│   └── review/
│
├── routes/
│   ├── admin.js
│   ├── auth.js
│   ├── comments.js
│   ├── products.js
│   └── reviews.js
│
├── .env
├── .gitignore
├── app.js
├── CreateDbTable.sql
├── SeedData.sql
├── functions_&_stored_procedures.sql
├── package.json
└── README.md
```

## 11. Notes

- Members must be authenticated to access protected application features.
- Administrator functions require administrator privileges.
- Passwords are hashed using bcrypt.
- JWT authentication is used to protect API routes.
- Database operations use parameterized queries where applicable.
- The `.env` file and `node_modules` directory should not be committed to version control.