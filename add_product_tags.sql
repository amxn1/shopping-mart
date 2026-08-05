// Add tags column to products table for content-based filtering
-- Run this after add_product_timestamps.sql

ALTER TABLE products
ADD COLUMN IF NOT EXISTS tags TEXT[];

-- Create GIN index for efficient tag queries
CREATE INDEX IF NOT EXISTS idx_products_tags ON products USING GIN(tags);