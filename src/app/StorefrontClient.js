'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function StorefrontClient({ initialProducts, session }) {
  const [products, setProducts] = useState(initialProducts);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const router = useRouter();

  // Add product to cart
  const addToCart = (product) => {
    setErrorMsg('');
    setSuccessMsg('');
    const existing = cart.find((item) => item.product_id === product.product_id);

    if (existing) {
      if (existing.quantity >= product.stock_quantity) {
        setErrorMsg(`Cannot add more. Only ${product.stock_quantity} item(s) available in stock.`);
        return;
      }
      setCart(
        cart.map((item) =>
          item.product_id === product.product_id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  // Modify quantity of item in cart
  const updateQuantity = (productId, delta) => {
    setErrorMsg('');
    setSuccessMsg('');
    const product = products.find((p) => p.product_id === productId);

    setCart(
      cart
        .map((item) => {
          if (item.product_id === productId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > product.stock_quantity) {
              setErrorMsg(`Only ${product.stock_quantity} item(s) in stock.`);
              return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  // Remove item from cart
  const removeFromCart = (productId) => {
    setCart(cart.filter((item) => item.product_id !== productId));
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.refresh();
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  // Redirect to Checkout Page
  const handleCheckout = () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (!session) {
      setErrorMsg('Please sign in to complete your checkout.');
      router.push('/login');
      return;
    }

    if (cart.length === 0) {
      setErrorMsg('Your cart is empty.');
      return;
    }

    // Store cart in localStorage for /checkout page
    localStorage.setItem('shopping_mart_cart', JSON.stringify(cart));
    router.push('/checkout');
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + parseFloat(item.price) * item.quantity, 0);

  return (
    <div className="flex-1 min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-950 via-slate-900 to-black text-slate-200 flex flex-col">
      {/* Decorative Orbs */}
      <div className="absolute top-10 left-10 w-96 h-96 bg-violet-600/5 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-indigo-600/5 rounded-full blur-3xl -z-10 animate-pulse delay-500"></div>

      {/* Navigation Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white shadow-md shadow-violet-900/30">
              M
            </div>
            <h1 className="text-xl font-black bg-gradient-to-r from-violet-400 via-indigo-200 to-cyan-300 bg-clip-text text-transparent">
              Shopping Mart
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {session ? (
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Signed In</p>
                  <p className="text-sm font-medium text-slate-200">{session.name}</p>
                </div>
                {session.isAdmin && (
                  <Link
                    href="/admin"
                    className="text-xs font-semibold bg-violet-950/40 hover:bg-violet-900/60 border border-violet-900/50 text-violet-300 px-3.5 py-2 rounded-lg transition-colors duration-200"
                  >
                    Admin Portal
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700/60 text-slate-300 px-3.5 py-2 rounded-lg transition-colors duration-200"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="text-xs font-semibold bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white px-4 py=2.5 rounded-lg transition-all duration-200 shadow-md shadow-indigo-950/40"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Products Listing Grid */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              Explore Products
            </h2>
            <p className="text-xs text-slate-400 font-medium">
              Showing {products.length} items
            </p>
          </div>

          {products.length === 0 ? (
            <div className="text-center py-20 bg-slate-900/20 border border-slate-800/80 rounded-2xl text-slate-500">
              <p className="text-sm font-medium">No products available at the moment.</p>
              <p className="text-xs mt-1 text-slate-600">Please check back later or check database connection.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {products.map((product) => {
                const isOutOfStock = product.stock_quantity === 0;
                return (
                  <div
                    key={product.product_id}
                    className="bg-slate-900/40 backdrop-blur-sm border border-slate-850 hover:border-slate-800 rounded-2xl p-5 shadow-lg hover:shadow-xl transition-all duration-200 flex flex-col justify-between group relative overflow-hidden"
                  >
                    {/* Visual Card Accent */}
                    <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-violet-600/30 to-indigo-600/30 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>

                    {/* Product Image Container */}
                    <div className="w-full h-44 bg-slate-950/60 rounded-xl mb-4 overflow-hidden relative border border-slate-800/50 flex items-center justify-center group-hover:border-slate-700/60 transition-colors">
                      {product.image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 bg-slate-950/40">
                          <svg className="w-8 h-8 mb-1 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span className="text-[10px] text-slate-500 font-medium">No Image</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex justify-between items-start mb-3">
                        <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                          ID: #{product.product_id}
                        </span>
                        {product.stock_quantity <= 10 && product.stock_quantity > 0 && (
                          <span className="text-[10px] font-bold text-amber-400 bg-amber-950/20 px-2 py-0.5 rounded border border-amber-900/30">
                            Low Stock
                          </span>
                        )}
                        {isOutOfStock && (
                          <span className="text-[10px] font-bold text-rose-400 bg-rose-950/20 px-2 py-0.5 rounded border border-rose-900/30">
                            Sold Out
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-slate-200 group-hover:text-violet-300 transition-colors duration-200 mb-1">
                        {product.name}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium mb-2">
                        {isOutOfStock ? 'Out of stock' : `${product.stock_quantity} available`}
                      </p>
                      {product.vendor_name ? (
                        <p className="text-xs text-slate-500 mt-1">
                          Supplied by: {product.vendor_name}
                        </p>
                      ) : product.retailer_id ? (
                        <p className="text-xs text-slate-500 mt-1">
                          Supplied by Vendor ID: {product.retailer_id}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500 mt-1">
                          Supplied by Admin
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-800/60 flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500">Price</p>
                        <p className="text-lg font-black text-indigo-400">₹{parseFloat(product.price).toFixed(2)}</p>
                      </div>

                      <button
                        onClick={() => addToCart(product)}
                        disabled={isOutOfStock}
                        className="bg-slate-800 hover:bg-violet-600 disabled:bg-slate-900/80 text-slate-200 hover:text-white disabled:text-slate-600 font-semibold rounded-xl px-4 py-2.5 text-xs transition-all duration-200 border border-slate-700/60 hover:border-violet-500 disabled:border-slate-800/50 flex items-center gap-1.5 shadow-sm group-hover:shadow-violet-900/20 disabled:cursor-not-allowed"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                        </svg>
                        Add to Cart
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Shopping Cart Panel */}
        <div className="lg:col-span-1">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 shadow-xl sticky top-24 flex flex-col max-h-[calc(100vh-140px)]">
            <h2 className="text-lg font-bold text-slate-100 mb-6 flex items-center justify-between">
              <span>Your Cart</span>
              <span className="text-xs bg-indigo-950/60 border border-indigo-900/50 text-indigo-300 px-2 py-0.5 rounded-full font-semibold">
                {cart.reduce((sum, item) => sum + item.quantity, 0)} Items
              </span>
            </h2>

            {/* Error and Success Banners */}
            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-950/30 border border-rose-900/40 text-rose-300 text-xs text-center">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/40 text-emerald-300 text-xs text-center font-medium">
                {successMsg}
              </div>
            )}

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 min-h-[150px] scrollbar-thin scrollbar-thumb-slate-800">
              {cart.length === 0 ? (
                <div className="text-center py-12 text-slate-500 flex flex-col items-center justify-center h-full">
                  <svg className="w-10 h-10 text-slate-600 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                  </svg>
                  <p className="text-xs">Your shopping cart is empty.</p>
                  <p className="text-[10px] text-slate-600 mt-1">Add products from the catalog to get started.</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex justify-between items-center p-3 rounded-xl bg-slate-950/50 border border-slate-900/60 group"
                  >
                    <div className="max-w-[60%]">
                      <h4 className="font-semibold text-slate-200 truncate text-xs">{item.name}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">₹{parseFloat(item.price).toFixed(2)} each</p>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Quantity Controls */}
                      <div className="flex items-center border border-slate-800 bg-slate-950 rounded-lg p-0.5">
                        <button
                          onClick={() => updateQuantity(item.product_id, -1)}
                          className="text-slate-500 hover:text-slate-300 w-5 h-5 flex items-center justify-center transition-colors rounded hover:bg-slate-900"
                        >
                          -
                        </button>
                        <span className="text-xs font-bold text-slate-300 w-6 text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.product_id, 1)}
                          className="text-slate-500 hover:text-slate-300 w-5 h-5 flex items-center justify-center transition-colors rounded hover:bg-slate-900"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.product_id)}
                        className="text-slate-600 hover:text-rose-400 p-1 transition-colors duration-150"
                        title="Remove item"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Cart Summary & Checkout */}
            {cart.length > 0 && (
              <div className="border-t border-slate-850 pt-4 mt-4 space-y-4">
                <div className="flex justify-between text-xs font-semibold text-slate-400">
                  <span>Subtotal</span>
                  <span className="text-slate-200">₹{cartSubtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-slate-400">
                  <span>Shipping & Tax</span>
                  <span className="text-slate-200">Calculated at next step</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-slate-100 border-t border-slate-850/60 pt-3">
                  <span>Total Amount</span>
                  <span className="text-indigo-400">₹{cartSubtotal.toFixed(2)}</span>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl py-3 text-xs transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-indigo-950/40 flex justify-center items-center gap-1.5"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Checking Out...
                    </>
                  ) : (
                    'Proceed to Checkout'
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}