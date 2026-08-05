# Plan: Add Vendor Product Management Page

## Context
The retailer (vendor) is unable to add products after logging in. Currently, after login:
- Admin users are redirected to `/admin`
- Retailer and customer users are redirected to `/` (home)

We need to:
1. Modify the login redirect to send retailers to a new `/vendors` page where they can add and manage their own products.
2. Create the `/vendors` page (under `src/app/vendors/page.js`) that allows retailers to:
   - View their own products
   - Add new products (stock, price, name, image)
   - (Optionally) update existing products via the existing "add" endpoint (which increments stock if product exists)

## Approach

### 1. Update Login Redirect
Modify `src/app/login/page.js` to redirect based on user role:
- If `isAdmin` → `/admin`
- Else if `role === 'retailer'` → `/vendors`
- Else → `/` (home/customers)

### 2. Create Vendor Page Structure
Create directory `src/app/vendors` and add:
- `page.js` (server component): 
  - Verifies session and ensures user is an approved retailer
  - Fetgets the user's products (or all products and filter client-side for simplicity)
  - Passes initial products and session to a client component
- `VendorDashboardClient.js` (client component): 
  - Similar to `AdminDashboardClient` but tailored for vendors:
    - No vendor dropdown (product automatically assigned to the logged-in vendor)
    - Only display products where `retailer_id` matches the vendor's user ID
    - Hide delete button (only admins can delete)
    - Retain product addition form with same validation and image upload
    - Use same API endpoints (`/api/products` POST, `/api/upload`)

### 3. Reuse Existing Patterns
- Leverage existing session handling (`getSession` from `@/lib/session`)
- Reuse product API endpoints (`/api/products` POST and GET)
- Reuse image upload endpoint (`/api/upload`)
- Use similar UI components (forms, validation, loading states) as in admin dashboard

### 4. Files to Modify
- `src/app/login/page.js` - update redirect logic

### 5. Files to Create
- `src/app/vendors/page.js`
- `src/app/vendors/VendorDashboardClient.js`

### 6. Optional Backend Enhancement (Considered but not required for MVP)
- To improve efficiency, consider modifying `GET /api/products` to accept a `retailer_id` query parameter when the user is a retailer, returning only their products. Alternatively, create a new endpoint `GET /api/vendor/products`. 
  - For scope of this task, we can filter client-side.

### 7. Verification
- Test login as per user request, we will filter client-side.

### 8. User Experience
- Vendor lands on `/vendors` after login
- See a form to add new product at the top
- Below, a list of their own products (if any)
- Success/error messages after form submission
- Loading states during API calls

## Implementation Details

### Login Redirect Change
In `src/app/login/page.js`, replace lines 31-36:
```javascript
if (data.user.isAdmin) {
  router.push('/admin');
} else {
  router.push('/');
}
```
with:
```javascript
if (data.user.isAdmin) {
  router.push('/admin');
} else if (data.user.role === 'retailer') {
  router.push('/vendors');
} else {
  router.push('/');
}
```

### Vendor Page Server Component (`src/app/vendors/page.js`)
```javascript
'use server';

import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import VendorDashboardClient from './VendorDashboardClient';

export const dynamic = 'force-dynamic';

export default async function VendorsPage() {
  // 1. Server-side session verification
  const session = await getSession();
  if (!session || session.role !== 'retailer' || session.vendorStatus !== 'approved') {
    redirect('/login');
  }

  // 2. Fetch products (optional: filter by retailer_id for efficiency)
  let products = [];
  try {
    // Option A: Get all products and filter client-side (simple)
    const res = await query('SELECT * FROM products ORDER BY product_id ASC');
    products = res.rows;
    // Option B: Create a new endpoint for vendor products (requires backend change)
  } catch (err) {
    console.error('Failed to fetch products on server side:', err);
  }

  return (
    <VendorDashboardClient 
      initialProducts={products} 
      session={session} 
    />
  );
}
```

### Vendor Client Component (`src/app/vendors/VendorDashboardClient.js`)
Based on `AdminDashboardClient.js` with modifications:
- Remove vendor dropdown
- Set retailer_id implicitly (not in form) - rely on backend to set it from session
- In product list rendering, only show products where `product.retailer_id === session.userId`
- Remove delete button/button column (or keep but disabled - but backend already forbids)
- Adjust UI heading to "Vendor Dashboard" or "Manage Your Products"
- Keep same form fields: name, price, stock, image upload
- Keep same validation and upload logic

Note: The product addition form does not need a retailer_id field because the backend (`/api/products` POST) will set it to `session.userId` if the user is a retailer.

### Styling and Layout
- Match the styling of the admin dashboard (reuse same classes) for consistency
- Use same header/footer layout? The vendor page can be a standalone page; we can reuse the same header structure from AdminDashboardClient if desired, but for simplicity we can make it a full page component.

## Risks and Considerations
- Ensure that the vendor cannot tamper with the retailer_id via the API (the backend already enforces that if the user is a retailer, retailer_id is set to session.userId, ignoring any client-supplied retailer_id? Actually, the backend does not accept retailer_id from the client; it determines it solely from session. So safe.)
- The product list may show products from other vendors if we fetch all products and only filter by retailer_id on the client. This is a privacy issue but not a security issue (others cannot modify them). For better privacy, we should adjust the backend to only return the vendor's products. We'll note this as a future improvement.
- The vendor edit/update capability is limited to adding stock via duplicate product name (as per current API). If we want full edit capabilities, we would need a PUT endpoint. Out of scope for this request.

## Testing Plan
1. Login as a retailer (approved) → should redirect to `/vendors`
2. Verify that the vendor dashboard loads and shows only their products (if any)
3. Attempt to add a new product → verify it appears in the list
4. Attempt to add same product name again → verify stock increases
5. Login as admin → verify they still go to `/admin` and can see all products
6. Login as customer → verify they go to `/` (home)

## Dependencies
- None beyond existing codebase.