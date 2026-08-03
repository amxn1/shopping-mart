'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function VendorDashboardClient({ session }) {
  const [vendor, setVendor] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form state for adding product
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  useEffect(() => {
    let ignore = false;
    async function fetchDashboard() {
      setLoading(true);
      try {
        const res = await fetch('/api/vendor/dashboard', {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!res.ok) {
          throw new Error('Failed to fetch dashboard data');
        }
        const data = await res.json();
        if (!ignore) {
          setVendor(data.vendor);
          setProducts(data.products || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    fetchDashboard();
    return () => {
      ignore = true;
    };
  }, []);

  async function handleAddProduct(e) {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setAdding(true);

    if (!name.trim()) {
      setFormError('Product name is required.');
      setAdding(false);
      return;
    }
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError('Valid price is required.');
      setAdding(false);
      return;
    }
    const parsedStock = parseInt(stock, 10);
    if (isNaN(parsedStock) || parsedStock < 0) {
      setFormError('Valid stock quantity is required.');
      setAdding(false);
      return;
    }

    try {
      let finalImageUrl = imageUrl.trim() || null;

      // Upload local image file if selected
      if (selectedFile) {
        const uploadFormData = new FormData();
        uploadFormData.append('file', selectedFile);
        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: uploadFormData,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData.error || 'Failed to upload photo file.');
        }
        finalImageUrl = uploadData.url;
      }

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          price: parsedPrice,
          stock_quantity: parsedStock,
          image_url: finalImageUrl,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to add product');
      }

      const data = await res.json();
      setProducts((prev) => [...prev, data.product]);
      setFormSuccess('Product added successfully to your catalog!');
      setName('');
      setPrice('');
      setStock('');
      setImageUrl('');
      setSelectedFile(null);
      setPreviewUrl(null);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-950 via-slate-900 to-black text-slate-200 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Vendor Management Dashboard</h1>
            <p className="text-xs text-slate-400 mt-1">Welcome back, {session?.name}</p>
          </div>
          <div className="flex space-x-3">
            <Link
              href="/"
              className="text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700/60 text-slate-300 px-3 py-1.5 rounded transition-colors duration-200"
            >
              ← Back to Storefront
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/30 border border-red-900/40 text-red-400">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/40 text-emerald-400">
            {success}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mx-auto"></div>
            <p className="mt-2 text-slate-400">Loading dashboard...</p>
          </div>
        ) : (
          <>
            {/* Vendor Info Card */}
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 mb-6">
              <h2 className="text-lg font-bold text-slate-100 mb-4 flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-indigo-400"></span>
                Your Store Profile
              </h2>
              <div className="space-y-3">
                <div className="flex items-center">
                  <span className="font-semibold text-slate-400 w-32">Store Name:</span>
                  <span className="text-slate-300">{vendor?.vendor_name}</span>
                </div>
                <div className="flex items-center">
                  <span className="font-semibold text-slate-400 w-32">Description:</span>
                  <span className="text-slate-300">{vendor?.vendor_description || 'N/A'}</span>
                </div>
                <div className="flex items-center">
                  <span className="font-semibold text-slate-400 w-32">Your Commission:</span>
                  <span className="text-slate-300">
                    {100 - (vendor?.commission_rate || 0)}% (you keep)
                  </span>
                </div>
              </div>
            </div>

            {/* Products Inventory Section */}
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 mb-6">
              <h2 className="text-lg font-bold text-slate-100 mb-4">Your Listed Products ({products.length})</h2>

              {products.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-slate-400">
                    You haven&apos;t added any products yet. Use the form below to get started.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {products.map((product) => (
                    <div
                      key={product.product_id}
                      className="bg-slate-950/50 border border-slate-800/60 rounded-xl p-4 flex gap-4 items-center"
                    >
                      {product.image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-16 h-16 object-cover rounded flex-shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 bg-slate-800/50 rounded flex items-center justify-center flex-shrink-0 text-slate-500 text-xs">
                          No Image
                        </div>
                      )}
                      <div>
                        <h3 className="font-bold text-slate-200 text-sm">{product.name}</h3>
                        <p className="text-xs text-indigo-400 font-semibold mt-0.5">₹{product.price}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Stock: {product.stock_quantity}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Product Form */}
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-slate-100 mb-4">Add New Product to Store</h2>

              {formError && (
                <div className="mb-4 p-3 rounded-xl bg-red-950/30 border border-red-900/40 text-red-400 text-sm">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/40 text-emerald-400 text-sm">
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleAddProduct} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Product Title
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Wireless Ergonomic Mouse"
                    required
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="e.g. 1499.00"
                      required
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Initial Stock Quantity
                    </label>
                    <input
                      type="number"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="e.g. 50"
                      required
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Upload Product Photo
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="block w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-950/60 file:text-indigo-300 file:border-indigo-900/50 hover:file:bg-indigo-900/60 cursor-pointer border border-slate-800 rounded-xl p-1 bg-slate-950/80"
                    />
                  </div>

                  {previewUrl && (
                    <div className="flex items-center gap-3 p-2.5 bg-slate-950/60 border border-slate-800 rounded-xl">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Preview"
                        className="w-14 h-14 object-cover rounded-lg border border-indigo-500/50"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-200 truncate">{selectedFile?.name}</p>
                        <p className="text-[10px] text-slate-500">{(selectedFile?.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveFile}
                        className="text-xs text-rose-400 hover:text-rose-300 font-semibold px-2 py-1 bg-rose-950/40 rounded-lg border border-rose-900/40"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Or Image URL (optional)
                    </label>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={adding}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-xl transition-colors duration-200 disabled:opacity-50"
                >
                  {adding ? 'Adding Product...' : 'Add Product to Inventory'}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
