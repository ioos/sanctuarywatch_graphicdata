type Php = (code: string) => Promise<any>;

/** The answer to requests that the site itself sends to other servers. */
export type Answer = {
    /** A PHP pattern for the address, such as `#^https://api\.github\.com/#`. */
    url: string;
    method?: string;
    status?: number;
    headers?: Record<string, string>;
    body?: unknown;
    /** A download: the file, in wp-content of the site. */
    file?: string;
    /** The server can't be reached. */
    error?: string;
};
export type SentRequest = { url: string; method: string; headers: Record<string, string>; body: any };

const FOLDER = "WP_CONTENT_DIR . '/gd-e2e-";
const encoded = (value: unknown) => `base64_decode('${Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64')}')`;

const STUB = `<?php
// Answers requests of the site to other servers, for tests (fixtures/server-requests.ts).
add_filter('pre_http_request', function ($answered, $args, $url) {
    foreach (json_decode(file_get_contents(${FOLDER}answers.json'), true) as $answer) {
        if (!preg_match($answer['url'], $url) || (isset($answer['method']) && $answer['method'] !== $args['method'])) continue;
        file_put_contents(${FOLDER}requests.log', wp_json_encode(array('url' => $url, 'method' => $args['method'], 'headers' => (object) $args['headers'], 'body' => $args['body'])) . "\\n", FILE_APPEND);
        if (isset($answer['error'])) return new WP_Error('http_request_failed', $answer['error']);
        if (isset($answer['file'])) {
            copy(WP_CONTENT_DIR . '/' . $answer['file'], $args['filename']);
            return array('headers' => array(), 'body' => '', 'response' => array('code' => 200, 'message' => ''), 'cookies' => array(), 'filename' => $args['filename']);
        }
        $body = $answer['body'] ?? '';
        return array('headers' => $answer['headers'] ?? array(), 'body' => is_string($body) ? $body : wp_json_encode($body), 'response' => array('code' => $answer['status'] ?? 200, 'message' => ''), 'cookies' => array(), 'filename' => null);
    }
    return $answered;
}, 10, 3);`;

/**
 * Give answers to requests that the site sends to other servers, from now on
 * and instead of earlier ones. The first answer whose pattern matches counts.
 */
export async function answerRequests(php: Php, answers: Answer[]): Promise<void> {
    await php(`
        file_put_contents(${FOLDER}answers.json', ${encoded(answers)});
        file_put_contents(${FOLDER}requests.log', '');
        file_put_contents(WPMU_PLUGIN_DIR . '/gd-e2e-answers.php', ${encoded(STUB)});`);
}

/** The requests answered since the last call of answerRequests() or of this. */
export async function takeRequests(php: Php): Promise<SentRequest[]> {
    return php(`
        $lines = file(${FOLDER}requests.log', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        file_put_contents(${FOLDER}requests.log', '');
        return array_map(fn($line) => json_decode($line, true), $lines);`);
}
