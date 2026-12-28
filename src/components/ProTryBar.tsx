import React, { useState } from 'react';
import { Button, Card, Txt } from '@/components/ui';
import { LockIcon } from '@/components/icons';
import { SupportWizard } from '@/components/SupportWizard';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';

/** Under a Pro choice that is being tried on: what it is, the way to unlock it and the way back. */
export function ProTryBar({ title, onBack }: { title: string; onBack: () => void }) {
  const t = useTheme();
  const { tr } = useI18n();
  const [paywall, setPaywall] = useState(false);
  return (
    <Card>
      <Txt v="bodyStrong">{tr('Пробваш „{name}“', 'Trying on “{name}”', { name: title })}</Txt>
      <Txt v="caption" tone="textMuted" style={{ marginTop: 2, marginBottom: 12 }}>
        {tr('Безплатният изглед се връща, когато излезеш от този екран.', 'The free view comes back when you leave this screen.')}
      </Txt>
      <Button label={tr('Отключи с Azqm Pro', 'Unlock with Azqm Pro')} icon={<LockIcon size={20} color={t.c.onAccent} />} onPress={() => setPaywall(true)} />
      <Button label={tr('Върни безплатния изглед', 'Back to the free view')} variant="ghost" small onPress={onBack} style={{ marginTop: 4 }} />
      {paywall && (
        <SupportWizard
          initialStep={1}
          onClose={() => {
            setPaywall(false);
            onBack();
          }}
        />
      )}
    </Card>
  );
}
