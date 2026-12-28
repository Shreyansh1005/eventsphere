import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { setCurrency } from '../lib/format';

const DEFAULT_META = {
  categories: ['Technology', 'Music', 'Business', 'Workshops', 'Food & Drink', 'Art & Culture'],
  currency: 'USD',
  paymentMethods: ['card'],
  passFeesToBuyer: false,
  platformFeePercent: 5,
  platformFeeFixed: 0.5,
  stripe: false,
  online: false,
};

const MetaContext = createContext({ meta: DEFAULT_META, reloadMeta: () => {} });

export function MetaProvider({ children }) {
  const [meta, setMeta] = useState(DEFAULT_META);

  const reloadMeta = () =>
    api
      .get('/events/meta')
      .then((m) => {
        setCurrency(m.currency);
        setMeta({ ...DEFAULT_META, ...m, online: true });
      })
      .catch(() => setMeta((m) => ({ ...m, online: false })));

  useEffect(() => {
    reloadMeta();
  }, []);

  return <MetaContext.Provider value={{ meta, reloadMeta }}>{children}</MetaContext.Provider>;
}

export const useMeta = () => useContext(MetaContext);
