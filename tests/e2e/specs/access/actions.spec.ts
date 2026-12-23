import type { APIResponse } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { isRefused, signIn, type Session, type Who } from '../../fixtures/actions';
import { ACTIONS, type Action } from '../../fixtures/action-list';

/**
 * Every AJAX and form action of the plugin (ACC-03) refuses visitors,
 * requests without a valid nonce, and people without the permission. The
 * inventory guard (specs/inventory) keeps the list complete.
 */

const sessions = new Map<Who, Session>();

test.afterAll(async () => {
    for (const session of sessions.values()) await session.request.dispose();
    sessions.clear();
});

for (const action of ACTIONS) {
    test(`${action.name}: who may use it`, async ({ site, tutorial }) => {
        if (action.knownBug) test.fail(true, action.knownBug);

        const ids = { figure: (await tutorial('figure', 311)).id, modal: (await tutorial('modal', 212)).id };
        const send = async (who: Who, nonce: 'valid' | 'wrong' | 'none'): Promise<APIResponse> => {
            if (!sessions.has(who)) sessions.set(who, await signIn(site, who));
            const session = sessions.get(who)!;
            const params: Record<string, string> = { action: action.name, ...fill(action, ids) };
            if (nonce === 'wrong') params[action.nonceField] = '0123456789';
            if (nonce === 'valid') params[action.nonceField] = await session.nonce(action.nonce);
            const url = action.form ? '/wp-admin/admin-post.php' : '/wp-admin/admin-ajax.php';
            if (action.get) return session.request.get(url, { params, maxRedirects: 0 });
            return session.request.post(url, { multipart: { ...params, ...action.files }, maxRedirects: 0 });
        };

        expect(await isRefused(await send('visitor', 'wrong')), 'a visitor').toBe(true);
        expect(await isRefused(await send('admin', 'none')), 'an administrator without a nonce').toBe(true);
        expect(await isRefused(await send('admin', 'wrong')), 'an administrator with a wrong nonce').toBe(true);

        for (const who of action.refused) {
            expect(await isRefused(await send(who, 'valid')), `${who} with a valid nonce`).toBe(true);
        }

        // The request itself is right: it does get through for those who may.
        const allowed = await send(action.allowed, 'valid');
        expect([401, 403], `${action.allowed}: ${(await allowed.text()).slice(0, 200)}`).not.toContain(allowed.status());
        expect(['0', '-1'], action.allowed).not.toContain((await allowed.text()).trim());
        expect(await allowed.text(), action.allowed).not.toMatch(/permission/i);
    });
}

function fill(action: Action, ids: { figure: number; modal: number }): Record<string, string> {
    return Object.fromEntries(Object.entries(action.params ?? {}).map(([key, value]) => [key, value.replace('{figure}', String(ids.figure)).replace('{modal}', String(ids.modal))]));
}
