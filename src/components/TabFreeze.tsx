import React, { useEffect, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { Freeze } from 'react-freeze';

/**
 * Hidden tabs stay mounted but stop drawing: the fasting clock ticks every second, and every data change would otherwise
 * refetch and redraw all visited tabs, which made switching feel sluggish.
 *
 * Used instead of the tab bar's own `freezeOnBlur`. That one freezes the native screen as well, and a tab opened and left
 * within one timer tick was frozen before it heard "you are hidden": it then stayed on top of the other tabs.
 */
export function TabFreeze({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  const [frozen, setFrozen] = useState(false);
  // While drawing and not in an effect: when the tab is left again at once, it must not still count as frozen.
  if (focused && frozen) setFrozen(false);
  useEffect(() => {
    if (focused) return;
    // One more drawing first, so that the screen itself learns that it is hidden (films and clocks stop).
    const id = setTimeout(() => setFrozen(true), 0);
    return () => clearTimeout(id);
  }, [focused]);
  return <Freeze freeze={!focused && frozen}>{children}</Freeze>;
}
