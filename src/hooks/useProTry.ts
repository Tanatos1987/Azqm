import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { usePro } from '@/context/ProContext';

/**
 * Trying a Pro choice on before buying (as with the Pro themes): it shows until the screen is left, and buying Pro
 * meanwhile keeps it. `save` stores a choice for good and must be stable.
 */
export function useProTry<T>(proOnly: readonly T[], save: (value: T) => void) {
  const { isPro } = usePro();
  const [trying, setTrying] = useState<T | null>(null);

  useFocusEffect(useCallback(() => () => setTrying(null), []));

  useEffect(() => {
    if (isPro && trying != null) save(trying);
  }, [isPro, trying, save]);

  const choose = useCallback(
    (value: T) => {
      if (proOnly.includes(value) && !isPro) return setTrying(value);
      setTrying(null);
      save(value);
    },
    [proOnly, isPro, save]
  );
  const stop = useCallback(() => setTrying(null), []);

  return { trying, showBar: trying != null && !isPro, choose, stop };
}
