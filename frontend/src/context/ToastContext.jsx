import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext({ toasts: [], showToast: () => {}, dismiss: () => {} });

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const showToast = useCallback(
    (message, type = 'success', ms = 4200) => {
      const id = ++seq.current;
      setToasts((t) => [...t.slice(-3), { id, message, type }]);
      setTimeout(() => dismiss(id), ms);
    },
    [dismiss]
  );

  return <ToastContext.Provider value={{ toasts, showToast, dismiss }}>{children}</ToastContext.Provider>;
}

export const useToast = () => useContext(ToastContext);
