const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

// 1. Manually parse .env.local to load DATABASE_URL
const envPath = path.resolve(__dirname, '../.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const parts = trimmed.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      let val = parts.slice(1).join('=').trim();
      // Remove surrounding quotes if present
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      process.env[key] = val;
    }
  });
}

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('Error: DATABASE_URL is not defined in .env.local');
  process.exit(1);
}

// Extract base connection to postgres default database (to create the shopping_mart DB if missing)
 // e.g., 'postgresql://postgres:postgres@localhost:5432/shopping_mart' -> 'postgresql://postgres:postgres@localhost:5432/postgres'
const parsedUrl = new URL(dbUrl);
const dbName = parsedUrl.pathname.substring(1); // 'shopping_mart'
parsedUrl.pathname = '/postgres'; // connect to default DB first
const baseDbUrl = parsedUrl.toString();

async function init() {
  console.log(`Step 1: Connecting to default database to verify '${dbName}' database exists...`);
  const adminClient = new Client({ connectionString: baseDbUrl });
  try {
    await adminClient.connect();

  // Check if the target database exists = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount === 0) {
      console.log(`Database '${dbName}' does not exist. Creating it...`);
      // CREATE DATABASE cannot run inside a transaction block or with parameterized queries in some pg environments, so run raw SQL
      await adminClient.query(`CREATE DATABASE ${dbName}`);
      console.log(`Database '${dbName}' created successfully.`);
    } else {
      console.log(`Database '${dbName}' already exists.`);
    }
  } catch (err) {
    console.error('Error verifying/creating database:', err.message);
    process.exit(1);
  } finally {
    await adminClient.end();
  }

  console.log(`\nStep 2: Connecting directly to '${dbName}' to initialize tables...`);
  const client = new Client({ connectionString: dbUrl });
  try {
    await client.connect();

    // Drop tables in reverse dependency order
    console.log('Dropping existing tables if they exist...');
    await client.query('DROP TABLE IF EXISTS product_recommendations CASCADE;');
    await client.query('DROP TABLE IF EXISTS order_items CASCADE;');
    await client.query('DROP TABLE IF EXISTS orders CASCADE;');
    await client.query('DROP TABLE IF EXISTS products CASCADE;');
    await client.query('DROP TABLE IF EXISTS users CASCADE;');

    // Create tables
    console.log('Creating tables...');

    // Users Table
    await client.query(`
      CREATE TABLE users (
        user_id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        is_admin BOOLEAN DEFAULT FALSE
      );
    `);
    console.log(' - Created table: users');

    // Products Table
    await client.query(`
      CREATE TABLE products (
        product_id SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        stock_quantity INT NOT NULL CHECK (stock_quantity >= 0),
        image_url TEXT,
        tags TEXT[]
      );
    `);
    console.log(' - Created table: products');

    // Orders Table
    await client.query(`
      CREATE TABLE orders (
        order_id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
        total_amount DECIMAL(10, 2) NOT NULL,
        shipping_address TEXT NOT NULL,
        payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash on Delivery'
      );
    `);
    console.log(' - Created table: orders');

    // Order Items Table
    await client.query(`
      CREATE TABLE order_items (
        item_id SERIAL PRIMARY KEY,
        order_id INT NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
        product_id INT NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
        quantity INT NOT NULL CHECK (quantity > 0),
        price_at_purchase DECIMAL(10, 2) NOT NULL
      );
    `);
    console.log(' - Created table: order_items');

    // Product Recommendations Table (for caching)
    await client.query(`
      CREATE TABLE product_recommendations (
        id SERIAL PRIMARY KEY,
        product_id INT NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
        recommended_product_id INT NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
        type VARCHAR(20) NOT NULL, -- 'collaborative', 'content-based', 'unified'
        similarity DECIMAL(5, 4) NOT NULL,
        name VARCHAR(150) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        image_url TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log(' - Created table: product_recommendations');

    // Create indexes for better performance
    await client.query('CREATE INDEX IF NOT EXISTS idx_product_recommendations_product_type ON product_recommendations(product_id, type);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_products_tags ON products USING GIN(tags);');

    // Seed Data
    console.log('\nSeeding demo data...');

    // Hash passwords
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    const userPasswordHash = await bcrypt.hash('user123', 10);

    // Seed Users
    await client.query(`
      INSERT INTO users (name, email, password_hash, is_admin) VALUES
      ('Admin User', 'admin@shoppingmart.com', $1, TRUE),
      ('Regular Customer', 'user@shoppingmart.com', $2, FALSE);
    `, [adminPasswordHash, userPasswordHash]);
    console.log(' - Seeded users (Admin: admin@shoppingmart.com / admin123, User: user@shoppingmart.com / user123)');

    // Seed Products
    await client.query(`
      INSERT INTO products (name, price, stock_quantity, image_url, tags) VALUES
      ('Wireless Ergonomic Mouse', 29.99, 50, 'mouse.jpg', '{electronics,computer,accessories}'),
      ('RGB Mechanical Keyboard', 89.99, 30, 'keyboard.jpg', '{electronics,computer,gaming}'),
      ('27-inch 4K IPS Monitor', 329.50, 15, 'monitor.jpg', '{electronics,computer,display}'),
      ('USB-C Fast Charging Cable (2m)', 12.99, 100, 'cable.jpg', '{electronics,charging,cables}'),
      ('Adjustable Laptop Stand', 39.99, 45, 'stand.jpg', '{electronics,computer,accessories}'),
      ('Organic Bananas', 1.99, 100, 'bananas.jpg', '{food,grocery,organic,fruit}'),
      ('Whole Wheat Bread', 2.49, 50, 'bread.jpg', '{food,grocery,bakery}'),
      ('Free Range Eggs', 3.99, 30, 'eggs.jpg', '{food,grocery,protein,dairy}'),
      ('Almond Milk', 4.29, 20, 'almond-milk.jpg', '{food,grocery,dairy-free,vegan}'),
      ('Blueberry Muffins', 3.49, 15, 'muffins.jpg', '{food,grocery,bakery,snacks}');
    `);
    console.log(' - Seeded initial products inventory with tags');

    console.log('\nDatabase initialization completed successfully!');
  } catch (err) {
    console.error('Error initializing database:', err);
  } finally {
    await client.end();
  }
}

init();