import { runCLI } from '@wp-playground/cli';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * GD_DB=mysql: the test sites use a MySQL server, as real sites do, rather than
 * Playground's SQLite.
 *
 * The server is the one in GD_MYSQL ("user:password@127.0.0.1:3306"). Without it,
 * the run starts one of its own, with the program that comes with Local or that
 * is installed, and with its data in .cache/mysql. It never uses the databases of
 * your own sites.
 *
 * Each site has a database named gd_e2e_<process>_<port>. That of a golden site is
 * saved as a file beside it, so that it can be copied like one.
 */
export const MYSQL = process.env.GD_DB === 'mysql';

const PREFIX = 'gd_e2e_';
/** In the folder of a site while its database is being saved or filled. */
const DUMP = 'gd-database.json';

export const databaseName = (port: number) => `${PREFIX}${process.pid}_${port}`;

type Table = { name: string; create: string; columns: string[]; rows: (string | null)[][] };

function server(): { user: string; password: string; host: string } {
    const match = /^([^:@]+)(?::([^@]*))?@([^@]+)$/.exec(process.env.GD_MYSQL ?? '');
    if (!match) throw new Error('GD_MYSQL has to be like "user:password@127.0.0.1:3306".');
    return { user: match[1], password: match[2] ?? '', host: match[3] };
}

const inPhp = (text: string) => `'${text.replace(/[\\']/g, '\\$&')}'`;

/** PHP that connects, as $db. An error of the database is a fatal error of the script. */
function connect(database = ''): string {
    const { user, password, host } = server();
    const [address, port = '3306'] = host.split(':');
    return `<?php
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
        $db = new mysqli(${inPhp(address)}, ${inPhp(user)}, ${inPhp(password)}, ${inPhp(database)}, ${Number(port)});
        $db->set_charset('utf8mb4');
        $db->query("SET SESSION sql_mode = 'NO_AUTO_VALUE_ON_ZERO', foreign_key_checks = 0");
    `;
}

async function run(playground: any, code: string): Promise<string> {
    const { text } = await playground.run({ code: `${code}\necho '===done===';` });
    if (!text.endsWith('===done===')) throw new Error(`MySQL: ${text.slice(0, 1000)}`);
    return text.slice(0, -'===done==='.length);
}

/** Run PHP without a site, for what has to be done before there is one. */
async function runWithoutSite(port: number, code: string): Promise<string> {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'gd-mysql-'));
    const cli: any = await runCLI({
        command: 'server',
        port,
        workers: '1',
        verbosity: 'quiet',
        skipSqliteSetup: true,
        wordpressInstallMode: 'do-not-attempt-installing',
        'mount-before-install': [{ hostPath: empty, vfsPath: '/wordpress' }],
    } as any);
    try {
        return await run(cli.playground, code);
    } finally {
        await cli[Symbol.asyncDispose]();
        fs.rmSync(empty, { recursive: true, force: true });
    }
}

/** Write the settings of a site, before WordPress is there: its installer needs them. */
export async function newDatabase(dir: string, port: number): Promise<void> {
    const name = databaseName(port);
    await runWithoutSite(port, `${connect()} $db->query('CREATE DATABASE ${name} CHARACTER SET utf8mb4');`);
    const { user, password, host } = server();
    const salts = ['AUTH_KEY', 'SECURE_AUTH_KEY', 'LOGGED_IN_KEY', 'NONCE_KEY', 'AUTH_SALT', 'SECURE_AUTH_SALT', 'LOGGED_IN_SALT', 'NONCE_SALT'];
    const settings = { DB_NAME: name, DB_USER: user, DB_PASSWORD: password, DB_HOST: host, DB_CHARSET: 'utf8mb4', DB_COLLATE: '', ...Object.fromEntries(salts.map((salt) => [salt, `test ${salt}`])) };
    fs.writeFileSync(path.join(dir, 'wp-config.php'), `<?php
${Object.entries(settings).map(([key, value]) => `define( '${key}', ${inPhp(value)} );`).join('\n')}
$table_prefix = 'wp_';
/* That's all, stop editing! Happy publishing. */
if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
require_once ABSPATH . 'wp-settings.php';
`);
}

/** Save the database of a site as a file, and delete it from the server. */
export async function saveDatabase(playground: any, dir: string, port: number, file: string): Promise<void> {
    await run(playground, `${connect(databaseName(port))}
        $tables = array();
        foreach ($db->query('SHOW TABLES')->fetch_all() as list($name)) {
            $result = $db->query("SELECT * FROM \`$name\`");
            $tables[] = array(
                'name'    => $name,
                'create'  => $db->query("SHOW CREATE TABLE \`$name\`")->fetch_row()[1],
                'columns' => array_column($result->fetch_fields(), 'name'),
                'rows'    => $result->fetch_all(),
            );
        }
        file_put_contents('/wordpress/${DUMP}', json_encode($tables, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
        $db->query('DROP DATABASE ${databaseName(port)}');`);
    fs.renameSync(path.join(dir, DUMP), file);
}

/** Point a copy of a golden site at its own database, which fillDatabase() makes. */
export function useOwnDatabase(dir: string, port: number): void {
    const file = path.join(dir, 'wp-config.php');
    const { user, password, host } = server();
    let config = fs.readFileSync(file, 'utf8');
    // The server may have another address than when the golden site was built.
    for (const [key, value] of Object.entries({ DB_NAME: databaseName(port), DB_USER: user, DB_PASSWORD: password, DB_HOST: host })) {
        config = config.replace(new RegExp(`define\\( '${key}', '.*' \\);`), () => `define( '${key}', ${inPhp(value)} );`);
    }
    fs.writeFileSync(file, config);
}

/** Make the database of a site from a saved one, with every value changed by `replace`. */
export async function fillDatabase(playground: any, dir: string, port: number, saved: string, replace: (value: string) => string): Promise<void> {
    const tables: Table[] = JSON.parse(fs.readFileSync(saved, 'utf8'));
    for (const table of tables) table.rows = table.rows.map((row) => row.map((value) => (value === null ? null : replace(String(value)))));
    fs.writeFileSync(path.join(dir, DUMP), JSON.stringify(tables));
    const name = databaseName(port);
    await run(playground, `${connect()}
        $db->query('CREATE DATABASE ${name} CHARACTER SET utf8mb4');
        $db->select_db('${name}');
        $db->begin_transaction();
        foreach (json_decode(file_get_contents('/wordpress/${DUMP}'), true) as $table) {
            $db->query($table['create']);
            $insert = 'INSERT INTO \`' . $table['name'] . '\` (\`' . implode('\`, \`', $table['columns']) . '\`) VALUES ';
            foreach (array_chunk($table['rows'], 50) as $rows) {
                $db->query($insert . implode(', ', array_map(function ($row) use ($db) {
                    return '(' . implode(', ', array_map(function ($value) use ($db) {
                        return null === $value ? 'NULL' : "'" . $db->real_escape_string($value) . "'";
                    }, $row)) . ')';
                }, $rows)));
            }
        }
        $db->commit();
        unlink('/wordpress/${DUMP}');`);
}

export async function dropDatabase(playground: any, port: number): Promise<void> {
    await run(playground, `${connect()} $db->query('DROP DATABASE IF EXISTS ${databaseName(port)}');`);
}

/** Delete the databases that an interrupted run left on the server. */
export async function dropLeftovers(port: number, isRunning: (pid: number) => boolean): Promise<void> {
    const found = JSON.parse(await runWithoutSite(port, `${connect()} echo json_encode(array_column($db->query("SHOW DATABASES LIKE '${PREFIX.replaceAll('_', '\\\\_')}%'")->fetch_all(), 0));`));
    const old = (found as string[]).filter((name) => /^gd_e2e_\d+_\d+$/.test(name) && !isRunning(Number(name.split('_')[2])));
    if (old.length) await runWithoutSite(port, `${connect()} ${old.map((name) => `$db->query('DROP DATABASE ${name}');`).join(' ')}`);
}

/** The newest MySQL of Local (localwp.com), or the one that is installed. */
function findProgram(): string {
    const local = {
        darwin: path.join(os.homedir(), 'Library/Application Support/Local/lightning-services'),
        linux: path.join(os.homedir(), '.config/Local/lightning-services'),
        win32: path.join(process.env.APPDATA ?? '', 'Local/lightning-services'),
    }[process.platform as string] ?? '';
    const name = process.platform === 'win32' ? 'mysqld.exe' : 'mysqld';
    const versions = (fs.existsSync(local) ? fs.readdirSync(local) : [])
        .filter((folder) => folder.startsWith('mysql-'))
        .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    for (const version of versions) {
        const bin = path.join(local, version, 'bin');
        const places = fs.existsSync(bin) ? fs.readdirSync(bin) : [];
        // "darwin-arm64" before "darwin": a program for another processor may not start.
        for (const place of places.sort((a, b) => Number(b.includes(process.arch)) - Number(a.includes(process.arch)))) {
            const program = path.join(bin, place, 'bin', name);
            if (fs.existsSync(program) && spawnSync(program, ['--no-defaults', '--version']).status === 0) return program;
        }
    }
    if (spawnSync(name, ['--no-defaults', '--version']).status === 0) return name;
    throw new Error('No MySQL found. Install Local or MySQL, or give a server: GD_MYSQL="user:password@127.0.0.1:3306".');
}

/**
 * Start a MySQL server of our own, and set GD_MYSQL to it.
 *
 * @param folder Where to keep its data.
 * @returns A function that stops it.
 */
export async function startMysql(folder: string, port: number): Promise<() => Promise<void>> {
    const program = findProgram();
    // Made anew each time, as nothing in it is kept: a golden site is a file.
    fs.rmSync(folder, { recursive: true, force: true });
    fs.mkdirSync(folder, { recursive: true });
    const log = path.join(folder, 'log.txt');
    const data = path.join(folder, 'data');
    const base = path.isAbsolute(program) ? [`--basedir=${path.resolve(program, '../..')}`] : [];
    const made = spawnSync(program, ['--no-defaults', ...base, `--datadir=${data}`, '--initialize-insecure', `--log-error=${log}`]);
    const fail = () => new Error(`MySQL did not start (${program}):\n${fs.existsSync(log) ? fs.readFileSync(log, 'utf8').slice(-2000) : made.error ?? made.stderr}`);
    if (made.status !== 0) throw fail();

    const child = spawn(program, [
        '--no-defaults', ...base, `--datadir=${data}`, `--log-error=${log}`,
        `--port=${port}`, '--bind-address=127.0.0.1', '--mysqlx=OFF',
        // The path of a socket may have at most about 100 characters, which those in this folder can exceed.
        ...(process.platform === 'win32' ? [] : [`--socket=${path.join(os.tmpdir(), `gd-${port}.sock`)}`]),
        // Nothing here has to survive a power cut.
        '--disable-log-bin', '--innodb-flush-log-at-trx-commit=0',
    ], { stdio: 'ignore' });
    let ended = false;
    const end = new Promise<void>((resolve) => child.once('exit', () => { ended = true; resolve(); }));
    process.once('exit', () => child.kill());
    while (!(fs.existsSync(log) && fs.readFileSync(log, 'utf8').includes(`port: ${port}`))) {
        if (ended) throw fail();
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    process.env.GD_MYSQL = `root@127.0.0.1:${port}`;
    return async () => {
        child.kill();
        await end;
        fs.rmSync(folder, { recursive: true, force: true });
    };
}
