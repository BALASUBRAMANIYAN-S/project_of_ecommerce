// Loads Razorpay's checkout script once, only when the user pays online.
let loading = null;

export const loadRazorpay = () => {
  if (window.Razorpay) return Promise.resolve(true);
  if (!loading) {
    loading = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        loading = null;
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }
  return loading;
};

// Opens the payment window. Resolves with Razorpay's response on success,
// or rejects with { dismissed: true } / { failed: reason }.
export const payWithRazorpay = (options) =>
  new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: options.keyId,
      order_id: options.orderId,
      amount: options.amount,
      currency: options.currency,
      name: options.name,
      description: options.description,
      prefill: options.prefill,
      theme: { color: '#0e6f4e' },
      handler: resolve,
      modal: { ondismiss: () => reject({ dismissed: true }), confirm_close: true },
    });
    rzp.on('payment.failed', (res) => reject({ failed: res?.error?.description || 'Payment failed' }));
    rzp.open();
  });
