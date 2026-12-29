import React from 'react';
import { FoodEntryRow } from '@/components/FoodEntryRow';
import { Sheet } from '@/components/ui';
import type { FoodEntry } from '@/types';

/** The foods behind one piece on the plate or one meal on the clock; a tap opens the food. */
export function EntryListSheet({ title, entries, carbBasis, onClose, onPick }: { title: string; entries: FoodEntry[]; carbBasis: 'net' | 'total'; onClose: () => void; onPick: (entry: FoodEntry) => void }) {
  return (
    <Sheet visible onClose={onClose} title={title}>
      {entries.map((e) => (
        <FoodEntryRow key={e.id} entry={e} carbBasis={carbBasis} onPress={onPick} />
      ))}
    </Sheet>
  );
}
