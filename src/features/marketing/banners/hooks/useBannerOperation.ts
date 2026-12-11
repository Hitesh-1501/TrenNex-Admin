import { useContext } from 'react';
import { BannerOperationContext } from '../context/banner-operation-context';

export function useBannerOperation() {
  const value = useContext(BannerOperationContext);
  if (!value) throw new Error('BannerOperationProvider is required.');
  return value;
}
