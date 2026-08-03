'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CheckoutClient({ session }) {
  const [cart, setCart] = useState(() => {
    if (typeof window === 'undefined') return [];
    const storedCart = localStorage.getItem('shopping_mart_cart');
    if (storedCart) {
      try {
        const parsed = JSON.parse(storedCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {}
    }
    return [];
  });
  const [address, setAddress] = useState('');
  const [paymentMethod] = useState('Cash on Delivery'); // Fixed value
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successOrder, setSuccessOrder] = useState(null);
  const router = useRouter();

  // Redirect if cart is empty
  useEffect(() => {
    if (cart.length === 0 && !successOrder) {
      router.push('/');
    }
  }, [cart, successOrder, router]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!address.trim()) {
      setErrorMsg('Please enter your delivery address.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
            price: item.price,
          })),
          shipping_address: address.trim(),
          payment_method: paymentMethod,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to place order. Please try again.');
      } else {
        // Clear local storage cart
        localStorage.removeItem('shopping_mart_cart');
        
        // Show success screen
        setSuccessOrder({
          orderId: data.orderId,
          total: cartSubtotal,
          address: address.trim(),
          items: cart,
        });
      }
    } catch (err) {
      setErrorMsg('A network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + parseFloat(item.price) * item.quantity, 0);

  // Success Screen View
  if (successOrder) {
    return (
      <div className="flex-1 min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-950 via-slate-900 to-black text-slate-200 flex flex-col items-center justify-center p-4">
        {/* Decorative Orbs */}
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-emerald-600/10 rounded-full blur-3xl -z-10 animate-pulse"></div>

        <div className="w-full max-w-2xl bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-8 shadow-2xl space-y-6 text-center">
          <div className="w-16 h-16 bg-emerald-950/60 border border-emerald-900/60 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold bg-gradient-to-r from-emerald-400 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
              Order Placed Successfully!
            </h1>
            <p className="text-slate-400 text-sm">
              Thank you for shopping. Your order has been registered in our database.
            </p>
          </div>

          {/* Order Details Card */}
          <div className="bg-slate-950/70 border border-slate-850 rounded-2xl p-6 text-left space-y-4">
            <div className="flex justify-between border-b border-slate-850 pb-3 text-xs">
              <span className="text-slate-500 font-medium">Order Number:</span>
              <span className="font-mono text-emerald-300 font-bold">#{successOrder.orderId}</span>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs text-slate-500 font-medium block">Items Ordered:</span>
              {successOrder.items.map((item) => (
                <div key={item.product_id} className="flex justify-between text-xs text-slate-300">
                  <span>{item.name} <span className="text-slate-500">x{item.quantity}</span></span>
                  <span className="font-semibold">₹{(parseFloat(item.price) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between border-t border-slate-850/60 pt-3 text-xs">
              <span className="text-slate-500 font-medium">Payment Mode:</span>
              <span className="font-semibold text-slate-300">{paymentMethod}</span>
            </div>

            <div className="space-y-1 text-xs">
              <span className="text-slate-500 font-medium block">Delivery Address:</span>
              <p className="text-slate-300 leading-relaxed bg-slate-900/30 p-3 rounded-lg border border-slate-850/40">
                {successOrder.address}
              </p>
            </div>

            <div className="flex justify-between border-t border-slate-850 pt-3 text-sm font-extrabold text-slate-100">
              <span>Total Paid</span>
              <span className="text-indigo-400 text-base">₹{successOrder.total.toFixed(2)}</span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold rounded-xl px-6 py-3 text-sm transition-all duration-200 shadow-md shadow-emerald-950/40"
            >
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-950 via-slate-900 to-black text-slate-200 flex flex-col">
      {/* Navigation Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white shadow-md shadow-violet-900/30">
              M
            </div>
            <h1 className="text-xl font-black bg-gradient-to-r from-violet-400 via-indigo-200 to-cyan-300 bg-clip-text text-transparent">
              Shopping Mart Checkout
            </h1>
          </div>
          <Link
            href="/"
            className="text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700/60 text-slate-300 px-3.5 py-2 rounded-lg transition-colors duration-200"
          >
            ← Return to Store
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 grid grid-cols-1 lg:grid-cols-5 gap-8">
        
        {/* Left Side: Address and Payment Details */}
        <div className="lg:col-span-3">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-100 mb-2">Delivery Details & Payment</h2>
              <p className="text-xs text-slate-400">Complete the details below to dispatch your order.</p>
            </div>

            {errorMsg && (
              <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-900/40 text-rose-300 text-xs text-center font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handlePlaceOrder} className="space-y-6">
              
              {/* Delivery Address Input */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Shipping Address
                </label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter your complete street address, city, state, and pin code..."
                  rows="4"
                  required
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 rounded-xl px-4 py-3 text-xs text-slate-200 placeholder-slate-600 outline-none transition-all duration-200 resize-none leading-relaxed"
                />
              </div>

              {/* Mode of Payment (Readonly) */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Mode of Payment
                </label>
                <div className="p-4 rounded-xl bg-indigo-950/20 border border-indigo-900/40 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full border-2 border-indigo-400 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-indigo-400"></div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-200">Cash on Delivery (COD)</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Pay in cash when your order reaches your doorstep.</p>
                    </div>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-indigo-400 bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-900/30 tracking-wider">
                    Only option
                  </span>
                </div>
              </div>

              {/* Confirm Order Button */}
              <button
                type="submit"
                disabled={loading || cart.length === 0}
                className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl py-3.5 text-xs transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-indigo-950/40 flex justify-center items-center gap-1.5"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Processing Order...
                  </>
                ) : (
                  'Confirm & Place Order'
                )}
              </button>

            </form>
          </div>
        </div>

        {/* Right Side: Order Summary */}
        <div className="lg:col-span-2">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-6">
            <h3 className="text-md font-bold text-slate-100 pb-3 border-b border-slate-800">Order Summary</h3>
            
            <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.product_id} className="flex justify-between items-center text-xs">
                  <div className="max-w-[70%]">
                    <p className="font-semibold text-slate-200 truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">₹{parseFloat(item.price).toFixed(2)} each</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-300">₹{(parseFloat(item.price) * item.quantity).toFixed(2)}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Qty: {item.quantity}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-850 pt-4 space-y-3">
              <div className="flex justify-between text-xs font-semibold text-slate-400">
                <span>Subtotal</span>
                <span className="text-slate-200">₹{cartSubtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-slate-400">
                <span>Shipping Fee</span>
                <span className="text-emerald-400 font-bold">FREE</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-100 border-t border-slate-850/60 pt-3">
                <span>Amount Payable</span>
                <span className="text-indigo-400 text-base">₹{cartSubtotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
