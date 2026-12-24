#!/usr/bin/env node
/**
 * Runs ESLint, Stylelint or PHPCS and fails only on errors that aren't in a
 * baseline of known errors, the way typecheck-js.js works for TypeScript.
 *
 * Usage:
 *   node lint-baseline.js <eslint|stylelint|phpcs>                      Fail only on new errors.
 *   node lint-baseline.js <eslint|stylelint|phpcs> --generate-baseline  Rewrite the baseline from the current errors.
 *
 * The baseline (<tool>-baseline.json) holds a number of errors for each file
 * and rule. Line numbers and messages aren't kept, so editing a file does not
 * make its existing errors look new. The price: when a file goes over its
 * number for a rule, the script can't tell which of those errors is the new
 * one, and lists them all.
 *
 * Warnings are never counted.
 */

const { spawnSync } = require( 'child_process' );
const fs = require( 'fs' );
const path = require( 'path' );

const ROOT = __dirname;
const IN_CI = process.env.GITHUB_ACTIONS === 'true';
const MAX_LISTED = 20;

/**
 * @typedef {{file: string, line: number, col: number, rule: string, message: string}} LintError
 */

/**
 * @param {string} name A package's name.
 * @param {string} bin  Its script, relative to the package's folder.
 * @return {string} The script's full path.
 */
function binOf( name, bin ) {
	return path.join(
		path.dirname( require.resolve( `${ name }/package.json` ) ),
		bin
	);
}

const TOOLS = {
	eslint: {
		title: 'ESLint',
		script: 'lint:js',
		command: () => [
			process.execPath,
			[
				binOf( 'eslint', 'bin/eslint.js' ),
				'--ext',
				'.js',
				'plugins/graphic_data_plugin/',
				'themes/graphic_data_theme/',
				'--format',
				'json',
			],
		],
		// 1: errors found.
		statuses: [ 0, 1 ],
		parse: ( report ) =>
			report.flatMap( ( file ) =>
				file.messages
					.filter( ( m ) => m.severity === 2 )
					.map( ( m ) => ( {
						file: file.filePath,
						line: m.line || 1,
						col: m.column || 1,
						// A file that can't be parsed has an error without a rule.
						rule: m.ruleId || 'syntax',
						message: m.message,
					} ) )
			),
	},
	stylelint: {
		title: 'Stylelint',
		script: 'lint:css',
		command: () => [
			process.execPath,
			[
				binOf( 'stylelint', 'bin/stylelint.mjs' ),
				'plugins/graphic_data_plugin/**/*.css',
				'themes/graphic_data_theme/**/*.css',
				'--formatter',
				'json',
			],
		],
		// 2: errors found.
		statuses: [ 0, 2 ],
		parse: ( report ) =>
			report.flatMap( ( file ) =>
				file.warnings
					.filter( ( w ) => w.severity === 'error' )
					.map( ( w ) => ( {
						file: file.source,
						line: w.line || 1,
						col: w.column || 1,
						rule: w.rule,
						message: w.text,
					} ) )
			),
	},
	phpcs: {
		title: 'PHPCS',
		script: 'lint:php',
		command: () => [
			path.join( ROOT, 'vendor/bin/phpcs' ),
			[ '-q', '--report=json' ],
		],
		// 1 and 2: errors found; 2: some of them can be corrected by phpcbf.
		statuses: [ 0, 1, 2 ],
		parse: ( report ) =>
			Object.entries( report.files ).flatMap( ( [ file, result ] ) =>
				result.messages
					.filter( ( m ) => m.type === 'ERROR' )
					.map( ( m ) => ( {
						file,
						line: m.line || 1,
						col: m.column || 1,
						rule: m.source,
						message: m.message,
					} ) )
			),
	},
};

/**
 * Runs a tool and reads its report.
 *
 * @param {Object} tool One of TOOLS.
 * @return {LintError[]} The errors, with files relative to the repository.
 */
function run( tool ) {
	const [ command, args ] = tool.command();
	const result = spawnSync( command, args, {
		cwd: ROOT,
		encoding: 'utf8',
		maxBuffer: 256 * 1024 * 1024,
	} );

	if ( result.error ) {
		throw result.error;
	}

	// Stylelint writes its report to stderr.
	const report = [ result.stdout, result.stderr ].find( ( text ) =>
		/^\s*[[{]/.test( text )
	);
	if ( ! report || ! tool.statuses.includes( result.status ) ) {
		process.stderr.write( result.stdout + result.stderr );
		console.error( `${ tool.title } itself failed.` );
		process.exit( 2 );
	}

	return tool.parse( JSON.parse( report ) ).map( ( error ) => ( {
		...error,
		file: path
			.relative( ROOT, path.resolve( ROOT, error.file ) )
			.split( path.sep )
			.join( '/' ),
	} ) );
}

/**
 * @param {string} text Text for a workflow command of GitHub Actions.
 * @return {string} The same text, escaped.
 */
function escape( text ) {
	return text
		.replace( /%/g, '%25' )
		.replace( /\r/g, '%0D' )
		.replace( /\n/g, '%0A' );
}

const name = process.argv[ 2 ];
const tool = Object.hasOwn( TOOLS, name || '' ) ? TOOLS[ name ] : null;
if ( ! tool ) {
	console.error(
		`Usage: node lint-baseline.js <${ Object.keys( TOOLS ).join( '|' ) }> [--generate-baseline]`
	);
	process.exit( 2 );
}

const baselineFile = path.join( ROOT, `${ name }-baseline.json` );
const errors = run( tool );

/** @type {Map<string, LintError[]>} */
const groups = new Map();
for ( const error of errors ) {
	const key = `${ error.file } | ${ error.rule }`;
	groups.set( key, [ ...( groups.get( key ) || [] ), error ] );
}

if ( process.argv.includes( '--generate-baseline' ) ) {
	const sorted = {};
	for ( const key of [ ...groups.keys() ].sort() ) {
		sorted[ key ] = groups.get( key ).length;
	}
	fs.writeFileSync(
		baselineFile,
		JSON.stringify( sorted, null, '\t' ) + '\n'
	);
	console.log(
		`Wrote ${ errors.length } error(s) in ${ groups.size } group(s) to ${ path.basename( baselineFile ) }.`
	);
	process.exit( 0 );
}

// A missing baseline is a mistake, not a reason to call every error new.
const baseline = JSON.parse( fs.readFileSync( baselineFile, 'utf8' ) );

let added = 0;
const over = [];
for ( const [ key, group ] of groups ) {
	const extra = group.length - ( baseline[ key ] || 0 );
	if ( extra > 0 ) {
		added += extra;
		over.push( { key, group, extra } );
	}
}

let fixed = 0;
for ( const [ key, allowed ] of Object.entries( baseline ) ) {
	fixed += Math.max( 0, allowed - ( groups.get( key ) || [] ).length );
}

console.log(
	`${ tool.title } found ${ errors.length } error(s): ${ errors.length - added } in the baseline, ${ added } new.`
);

if ( fixed > 0 ) {
	const note = `${ fixed } baseline error(s) no longer occur. Run "npm run ${ tool.script }:baseline" and commit ${ path.basename( baselineFile ) } to lock in the fix.`;
	console.log(
		IN_CI ? `::notice title=${ tool.title } baseline::${ note }` : note
	);
}

if ( added > 0 ) {
	for ( const { key, group, extra } of over ) {
		const known = group.length - extra;
		const heading = known
			? `${ key }: ${ extra } new, ${ known } known. The new one(s) are among these:`
			: `${ key }: ${ extra } new`;
		console.log( `\n${ heading }` );
		for ( const error of group.slice( 0, MAX_LISTED ) ) {
			console.log(
				`  ${ error.file }:${ error.line }:${ error.col } - ${ error.message }`
			);
		}
		if ( group.length > MAX_LISTED ) {
			console.log(
				`  ... and ${ group.length - MAX_LISTED } more. "npm run ${ tool.script }" lists them all.`
			);
		}
		if ( IN_CI ) {
			// One annotation for each file and rule. It has a line only when
			// it is certain that the error on it is new.
			const { file, line, col, rule, message } = group[ 0 ];
			const place = known ? '' : `,line=${ line },col=${ col }`;
			const text = known
				? `${ extra } more error(s) of ${ rule } than the ${ known } known one(s) in this file. The log lists them.`
				: `${ message }${ extra > 1 ? ` (and ${ extra - 1 } more of this rule in this file)` : '' }`;
			console.log(
				`::error file=${ file }${ place },title=${ tool.title } ${ rule }::${ escape( text ) }`
			);
		}
	}
	console.log( '\nFix the new error(s).' );
	process.exit( 1 );
}
