import { request, type APIRequestContext, type APIResponse } from '@playwright/test';
import { runPhp, type PlaygroundSite } from './playground';

/**
 * Requests to the plugin's AJAX and form actions, as someone could send them
 * without the plugin's screens: from any account, with any values.
 */
export type Who = 'visitor' | 'subscriber' | 'author' | 'editor' | 'admin';

export type Session = {
    request: APIRequestContext;
    /** A nonce that WordPress accepts from this person, whether or not a screen shows it to them. */
    nonce: (action: string) => Promise<string>;
};

export async function signIn(site: PlaygroundSite, who: Who): Promise<Session> {
    const context = await request.newContext({ baseURL: site.serverUrl });
    // Playground answers the first request of a session with a redirect to itself.
    await context.get('/wp-login.php');
    if (who === 'visitor') return { request: context, nonce: async () => '' };
    await context.post('/wp-login.php', { form: { log: who, pwd: 'password', 'wp-submit': 'Log In', testcookie: '1' } });
    const cookie = (await context.storageState()).cookies.find(({ name }) => name.startsWith('wordpress_logged_in_'));
    if (!cookie) throw new Error(`Signing in as ${who} failed.`);
    return {
        request: context,
        // Nonces belong to a session, which WordPress reads from the cookie.
        nonce: (action) =>
            runPhp(site, `
                $_COOKIE[LOGGED_IN_COOKIE] = rawurldecode(base64_decode('${Buffer.from(cookie.value).toString('base64')}'));
                wp_set_current_user(get_user_by('login', '${who}')->ID);
                return wp_create_nonce('${action}');`),
    };
}

/** Whether a response says no: an error status, WordPress's -1 or 0, or a JSON error. */
export async function isRefused(response: APIResponse): Promise<boolean> {
    if (response.status() >= 500) throw new Error(`${response.url()} crashed (${response.status()}): ${(await response.text()).slice(0, 500)}`);
    if (response.status() >= 400) return true;
    const body = (await response.text()).trim();
    if (body === '0' || body === '-1') return true;
    try {
        const json = JSON.parse(body);
        // The edit links answer with an empty address.
        return json.success === false || json.data?.url === '';
    } catch {
        return false;
    }
}
