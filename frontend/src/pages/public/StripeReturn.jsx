import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client';

/** Landing page after Stripe Checkout — verifies the session and confirms the order */
export default function StripeReturn() {
  const [params] = useSearchParams();
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    const id = params.get('payment');
    if (!id) return setState({ status: 'error', message: 'Missing payment reference.' });
    api.post(`/checkout/${id}/verify`).then((r) => setState({ status: 'ok', reg: r.data.registration })).catch((e) => setState({ status: 'error', message: e.message }));
  }, [params]);
  return (
    <div className="ps-shell grid place-items-center px-4">
      <div className="ps-panel ps-panel-glow p-8 max-w-md w-full text-center">
        {state.status === 'loading' && <><Loader2 className="w-10 h-10 mx-auto animate-spin" style={{ color: 'var(--ps-gold-hi)' }} /><p className="mt-4 ps-soft">Confirming your payment…</p></>}
        {state.status === 'ok' && <><CheckCircle2 className="w-12 h-12 mx-auto" style={{ color: 'var(--ps-ok)' }} /><h1 className="ps-title text-[1.8rem] mt-4">You're in!</h1><p className="ps-soft mt-2">Order {state.reg.orderNumber} is confirmed.</p><Link to="/me/tickets" className="ps-btn ps-btn-gold mt-6">View my tickets</Link></>}
        {state.status === 'error' && <><AlertTriangle className="w-12 h-12 mx-auto" style={{ color: 'var(--ps-warn)' }} /><h1 className="ps-title text-[1.6rem] mt-4">Payment not confirmed</h1><p className="ps-soft mt-2">{state.message}</p><Link to="/" className="ps-btn mt-6">Back to events</Link></>}
      </div>
    </div>
  );
}
