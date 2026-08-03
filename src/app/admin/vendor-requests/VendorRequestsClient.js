'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

export default function VendorRequestsClient({ session }) {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let ignore = false;
    async function loadRequests() {
      setLoading(true);
      try {
        const res = await fetch('/api/vendor/requests', {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!res.ok) {
          throw new Error('Failed to fetch vendor requests');
        }
        const data = await res.json();
        if (!ignore) {
          setVendors(data.vendors || []);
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
    loadRequests();
    return () => {
      ignore = true;
    };
  }, []);

  async function handleApprove(vendorId) {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/vendor/requests/${vendorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to approve vendor');
      }
      setVendors((prev) => prev.filter((v) => (v.user_id ?? v.userId) !== vendorId));
      setSuccess('Vendor approved successfully.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReject(vendorId) {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/vendor/requests/${vendorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to reject vendor');
      }
      setVendors((prev) => prev.filter((v) => (v.user_id ?? v.userId) !== vendorId));
      setSuccess('Vendor rejected.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-950 via-slate-900 to-black text-slate-200 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-slate-100">Vendor Partnership Requests</h1>
          <Link
            href="/admin"
            className="text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700/60 text-slate-300 px-3 py-1.5 rounded transition-colors duration-200"
          >
            ← Back to Dashboard
          </Link>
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
            <p className="mt-2 text-slate-400">Loading vendor requests...</p>
          </div>
        ) : vendors.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-400">No pending vendor requests at the moment.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {vendors.map((vendor) => {
              const id = vendor.user_id ?? vendor.userId;
              return (
                <div key={id} className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6">
                  <div className="mb-4">
                    <h2 className="text-lg font-bold text-slate-100">{vendor.vendor_name || vendor.name}</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Email: {vendor.email}
                    </p>
                  </div>
                  <div className="mb-3">
                    <p className="font-semibold text-slate-400 mb-1">Description:</p>
                    <p className="text-slate-300">{vendor.vendor_description || 'No description provided.'}</p>
                  </div>
                  <div className="mb-3">
                    <p className="font-semibold text-slate-400 mb-1">Commission Rate (platform cut):</p>
                    <p className="text-slate-300">{vendor.commission_rate}%</p>
                  </div>

                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => handleApprove(id)}
                      disabled={loading}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition-colors duration-200 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleReject(id)}
                      disabled={loading}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-medium rounded-lg transition-colors duration-200 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
