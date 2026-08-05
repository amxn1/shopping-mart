import pool from './src/lib/db.js';
import { getTagsForEvent } from './src/lib/eventTags.js';

async function testBoost() {
  const client = await pool.connect();
  try {
    // Get event from command line or default to winter
    const event = process.argv[2] || 'winter';
    const eventTagsArray = event ? getTagsForEvent(event) : null;
    const eventTagsLower = eventTagsArray ? eventTagsArray.map(tag => tag.toLowerCase()) : [];

    console.log(`Testing event: ${event}`);
    console.log(`Event tags: ${JSON.stringify(eventTagsArray)}`);

    const res = await client.query(`
      SELECT p.product_id, p.name, p.price, p.stock_quantity, p.image_url, p.created_at, p.retailer_id,
             p.tags,
             u.vendor_name, u.name as vendor_user_name
      FROM products p
      LEFT JOIN users u ON p.retailer_id = u.user_id
      ORDER BY p.product_id ASC
    `);

    let products = res.rows.map(row => {
      // tags is either null or a JavaScript array (from pg library)
      const tagsArray = Array.isArray(row.tags) ? row.tags : [];
      const tagsLower = tagsArray.map(tag => tag.toLowerCase().trim());

      let boostScore = 0;
      if (eventTagsLower && eventTagsLower.length > 0) {
        const set = new Set(tagsLower);
        for (const tag of eventTagsLower) {
          if (set.has(tag)) {
            boostScore++;
          }
        }
      }

      return {
        product_id: row.product_id,
        name: row.name,
        price: parseFloat(row.price),
        stock_quantity: row.stock_quantity,
        image_url: row.image_url,
        created_at: row.created_at,
        retailer_id: row.retailer_id,
        vendor_name: row.vendor_name,
        vendor_user_name: row.vendor_user_name,
        tags: tagsArray, // keep the original array (or null)
        boostScore: boostScore
      };
    });

    // If event is specified, sort by boostScore descending, then product_id ascending
    if (event) {
      products.sort((a, b) => {
        if (b.boostScore !== a.boostScore) {
          return b.boostScore - a.boostScore;
        }
        return a.product_id - b.product_id;
      });
    }

    console.log('\nAll products (sorted by boost for event):');
    products.forEach(p => {
      console.log(`ID: ${p.product_id}, Name: ${p.name}, Boost: ${p.boostScore}, Tags: ${JSON.stringify(p.tags)}`);
    });

    // Show top 3
    console.log('\nTop 3 products for event:');
    products.slice(0, 3).forEach(p => {
      console.log(`ID: ${p.product_id}, Name: ${p.name}, Boost: ${p.boostScore}, Tags: ${JSON.stringify(p.tags)}`);
    });
  } catch (err) {
    console.error('Error:', err);
  } finally {
    client.release();
  }
}
testBoost();
