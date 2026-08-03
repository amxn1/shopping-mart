-- SQL to extend schema for retailer/vendor feature
-- Run these statements against the PostgreSQL database

-- Extend users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'customer',
ADD COLUMN IF NOT EXISTS vendor_status VARCHAR(20) DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS vendor_name TEXT,
ADD COLUMN IF NOT EXISTS vendor_description TEXT,
ADD COLUMN IF NOT EXISTS commission_rate NUMERIC(5,2) DEFAULT 0.00; -- platform commission percentage

-- Extend products table
ALTER TABLE products
ADD COLUMN IF NOT EXISTS retailer_id INTEGER REFERENCES users(user_id),
ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Optional: add indexes for performance
CREATE INDEX IF NOT EXISTS idx_products_retailer_id ON products(retailer_id);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, vendor_status);

-- Ensure existing users have a role (set to 'customer' if null)
UPDATE users SET role = 'customer' WHERE role IS NULL;
-- Ensure existing vendors have pending status if role retailer and status null
UPDATE users SET vendor_status = 'pending' WHERE role = 'retailer' AND vendor_status IS NULL;
