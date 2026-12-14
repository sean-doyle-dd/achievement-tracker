import { Button } from '@datadog/druids/form/Button';
import { InputText } from '@datadog/druids/form/InputText';
import { RefreshIcon } from '@datadog/druids/icons/Refresh';
import { Text } from '@datadog/druids/typography/Text';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { CREDLY_USER } from '../lib/credly';
import { store } from '../lib/store';
import { errText } from '../lib/ui';

/** Pull badges from your public Credly profile, so certs are logged once (on Credly) and show up here. */
export function CredlySync() {
    const qc = useQueryClient();
    const settingsQ = useQuery({ queryKey: ['settings'], queryFn: () => store.settings() });
    const [typed, setUser] = useState<string | null>(null); // null until edited: show the saved username
    const user = typed ?? settingsQ.data?.credlyUser ?? '';
    const name = user.trim().replace(/^https?:\/\/(www\.)?credly\.com\/users\//i, '').replace(/\/.*$/, '');
    const valid = CREDLY_USER.test(name);

    const sync = useMutation({
        mutationFn: async () => {
            if (name !== settingsQ.data?.credlyUser) await store.saveSettings({ credlyUser: name });
            return store.syncCredly(name);
        },
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['entries'] }); qc.invalidateQueries({ queryKey: ['settings'] }); },
    });
    const r = sync.data;

    return (
        <div className="at-credly">
            <Text size="sm" variant="secondary">Import Credly badges</Text>
            <InputText size="sm" width={220} value={user} onChange={(e) => setUser(e.target.value)} placeholder="your Credly username"
                onReturn={() => valid && sync.mutate()} ariaAttrs={{ 'aria-label': 'Credly username' }} />
            <Button size="sm" isNaked icon={RefreshIcon} isLoading={sync.isPending} isDisabled={!valid || sync.isPending} onClick={() => sync.mutate()} label="Sync badges" />
            <Text size="sm" variant={sync.isError ? 'danger' : 'tertiary'}>
                {sync.isError ? errText(sync.error, 'Could not read Credly.')
                    : r ? `Found ${r.found}: added ${r.added}, ${r.skipped} already logged${r.failed ? `, ${r.failed} failed` : ''}.`
                    : 'Public badges only; nothing is added twice.'}
            </Text>
        </div>
    );
}
