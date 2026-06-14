'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminDashboardClient({ initialProducts, session }) {
  const [products, setProducts] = useState(initialProducts);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setLoading(true);

    // Basic Client-side validation
    if (!name.trim()) {
      setFormError('Product name is required.');
      setLoading(false);
      return;
    }
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError('Price must be a valid number greater than 0.');
      setLoading(false);
      return;
    }
    const parsedStock = parseInt(stock);
    if (isNaN(parsedStock) || parsedStock < 0) {
      setFormError('Stock must be a valid non-negative integer.');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          price: parsedPrice,
          stock_quantity: parsedStock,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setFormError(data.error || 'Failed to add product');
      } else {
        setFormSuccess(data.message || 'Product saved successfully!');
        // Update local state list instantly
        setProducts((prev) => {
          const exists = prev.some((p) => p.product_id === data.product.product_id);
          if (exists) {
            return prev.map((p) => p.product_id === data.product.product_id ? data.product : p);
          }
          return [...prev, data.product];
        });
        // Reset form
        setName('');
        setPrice('');
        setStock('');
      }
    } catch (err) {
      setFormError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (productId, productName) => {
    setFormError('');
    setFormSuccess('');
    if (!window.confirm(`Are you sure you want to delete '${productName}' from inventory?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/products?id=${productId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to delete product.');
      } else {
        setFormSuccess(data.message || 'Product deleted successfully.');
        setProducts((prev) => prev.filter((p) => p.product_id !== productId));
      }
    } catch (err) {
      setFormError('Connection error. Please try again.');
    }
  };

  // Status badge logic
  const getStockBadge = (quantity) => {
    if (quantity === 0) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-950/40 border border-rose-900/60 text-rose-300">
          Out of Stock
        </span>
      );
    } else if (quantity <= 10) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-950/40 border border-amber-900/60 text-amber-300 animate-pulse">
          Low Stock ({quantity})
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950/40 border border-emerald-900/60 text-emerald-300">
          In Stock ({quantity})
        </span>
      );
    }
  };

  return (
    <div className="flex-1 min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-950 via-slate-900 to-black text-slate-200">
      {/* Admin Dashboard Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-extrabold bg-gradient-to-r from-violet-400 via-indigo-200 to-cyan-300 bg-clip-text text-transparent">
              Shopping Mart Admin
            </h1>
            <span className="text-xs uppercase px-2 py-0.5 bg-slate-800 text-slate-400 rounded-md font-mono tracking-wider">
              Control Panel
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-slate-400">Logged in as:</p>
              <p className="text-sm font-medium text-indigo-300">{session?.name || 'Admin'}</p>
            </div>
            <Link
              href="/"
              className="text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700/60 text-slate-300 px-3.5 py-2 rounded-lg transition-colors duration-200"
            >
              View Storefront
            </Link>
            <button
              onClick={handleLogout}
              className="text-xs font-medium bg-red-950/60 hover:bg-red-900/80 border border-red-900/50 text-red-300 px-3.5 py-2 rounded-lg transition-colors duration-200"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Add Product Form Column */}
          <div className="lg:col-span-1">
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 shadow-xl sticky top-24">
              <h2 className="text-lg font-bold text-slate-100 mb-6 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500 animate-ping"></span>
                Add New Product
              </h2>

              {formError && (
                <div className="mb-4 p-3.5 rounded-xl bg-red-950/30 border border-red-900/40 text-red-400 text-xs">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="mb-4 p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-900/40 text-emerald-400 text-xs">
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleAddProduct} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Product Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ultra-wide Monitor"
                    required
                    className="w-full bg-slate-950/80 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 placeholder-slate-600 outline-none transition-all duration-200"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Price (INR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="99.99"
                      required
                      className="w-full bg-slate-950/80 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 placeholder-slate-600 outline-none transition-all duration-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Stock Qty
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="25"
                      required
                      className="w-full bg-slate-950/80 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 placeholder-slate-600 outline-none transition-all duration-200"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl py-3 text-xs transition-all duration-200 focus:ring-2 focus:ring-violet-500/50 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-indigo-950/40 flex justify-center items-center gap-1.5"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Adding...
                    </>
                  ) : (
                    'Add Product'
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Inventory Table Column */}
          <div className="lg:col-span-2">
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  Inventory Stock List
                </h2>
                <span className="text-xs text-slate-400 font-medium bg-slate-800/60 border border-slate-700/50 px-2.5 py-1 rounded-lg">
                  Total Items: {products.length}
                </span>
              </div>

              {products.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl text-slate-500">
                  <p className="text-sm">No products found in database.</p>
                  <p className="text-xs mt-1">Use the form on the left to add your first product.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">ID</th>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Price</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-xs">
                      {products.map((product) => (
                        <tr key={product.product_id} className="hover:bg-slate-850/40 transition-colors duration-150">
                          <td className="py-3.5 px-4 font-mono text-slate-500">#{product.product_id}</td>
                          <td className="py-3.5 px-4 font-semibold text-slate-200">{product.name}</td>
                          <td className="py-3.5 px-4 text-indigo-300 font-semibold">₹{parseFloat(product.price).toFixed(2)}</td>
                          <td className="py-3.5 px-4 text-center">{getStockBadge(product.stock_quantity)}</td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              onClick={() => handleDeleteProduct(product.product_id, product.name)}
                              className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800/60 transition-colors duration-150 text-sm"
                              title="Delete Product"
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
