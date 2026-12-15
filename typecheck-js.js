#!/usr/bin/env node
/**
 * Type-checks the plugin and theme JavaScript with the TypeScript compiler
 * (tsconfig.checkjs.json) and compares the result with a baseline of known
 * errors, the way phpstan-baseline.neon works for PHPStan.
 *
 * Usage:
 *   node typecheck-js.js                      Fail only on errors not in the baseline.
 *   node typecheck-js.js --generate-baseline  Rewrite the baseline from the current errors.
 *   node typecheck-js.js --all                Print every error, baseline or not.
 *
 * Errors are matched by file, error code and message, not by line number, so
 * editing a file does not make its existing errors look new. When a file has
 * more errors of one kind than the baseline allows, the extra ones are new.
 *
 * Inside GitHub Actions each new error is printed as an ::error annotation, so
 * it shows inline on the commit or pull request.
 */

const { spawnSync } = require( 'child_process' );
const fs = require( 'fs' );
const path = require( 'path' );

const ROOT = __dirname;
const CONFIG = path.join( ROOT, 'tsconfig.checkjs.json' );
const BASELINE = path.join( ROOT, 'typecheck-js-baseline.json' );
const IN_CI = process.env.GITHUB_ACTIONS === 'true';

const args = process.argv.slice( 2 );
const generate = args.includes( '--generate-baseline' );
const showAll = args.includes( '--all' );

/**
 * Runs tsc and parses its output.
 *
 * @return {Array<{file: string, line: number, col: number, code: string, message: string}>} The errors.
 */
function runTsc() {
	const tsc = require.resolve( 'typescript/bin/tsc' );
	const result = spawnSync(
		process.execPath,
		[ tsc, '-p', CONFIG, '--pretty', 'false' ],
		{ cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
	);

	if ( result.error ) {
		throw result.error;
	}

	const errors = [];
	const pattern = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

	for ( const line of result.stdout.split( '\n' ) ) {
		const match = line.match( pattern );
		if ( match ) {
			errors.push( {
				file: match[ 1 ].split( path.sep ).join( '/' ),
				line: Number( match[ 2 ] ),
				col: Number( match[ 3 ] ),
				code: match[ 4 ],
				message: match[ 5 ],
			} );
		}
	}

	// tsc exits non-zero when it finds errors; anything else with no parsed
	// errors means tsc itself failed (bad config, crash).
	if ( errors.length === 0 && result.status !== 0 ) {
		process.stderr.write( result.stdout + result.stderr );
		console.error( 'tsc failed without reporting type errors.' );
		process.exit( 2 );
	}

	return errors;
}

/**
 * @param {{file: string, code: string, message: string}} error A parsed error.
 * @return {string} The key the baseline counts errors by.
 */
function keyOf( error ) {
	return `${ error.file } | ${ error.code } | ${ error.message }`;
}

/**
 * @param {{file: string, line: number, col: number, code: string, message: string}} error A parsed error.
 * @return {string} The error as one line of output.
 */
function format( error ) {
	if ( IN_CI ) {
		const message = `${ error.code }: ${ error.message }`
			.replace( /%/g, '%25' )
			.replace( /\r/g, '%0D' )
			.replace( /\n/g, '%0A' );
		return `::error file=${ error.file },line=${ error.line },col=${ error.col },title=TypeScript ${ error.code }::${ message }`;
	}
	return `${ error.file }:${ error.line }:${ error.col } - ${ error.code }: ${ error.message }`;
}

const errors = runTsc();

const counts = {};
for ( const error of errors ) {
	const key = keyOf( error );
	counts[ key ] = ( counts[ key ] || 0 ) + 1;
}

if ( generate ) {
	const sorted = {};
	for ( const key of Object.keys( counts ).sort() ) {
		sorted[ key ] = counts[ key ];
	}
	fs.writeFileSync( BASELINE, JSON.stringify( sorted, null, '\t' ) + '\n' );
	console.log(
		`Wrote ${ errors.length } error(s) in ${ Object.keys( sorted ).length } group(s) to ${ path.basename( BASELINE ) }.`
	);
	process.exit( 0 );
}

if ( showAll ) {
	errors.forEach( ( error ) => console.log( format( error ) ) );
	console.log( `\n${ errors.length } type error(s) in total.` );
	process.exit( errors.length ? 1 : 0 );
}

const baseline = fs.existsSync( BASELINE )
	? JSON.parse( fs.readFileSync( BASELINE, 'utf8' ) )
	: {};

// Errors past the baseline's count for their key are new. Line numbers are not
// tracked, so for a key with more errors than allowed the last ones are shown.
const seen = {};
const newErrors = [];
for ( const error of errors ) {
	const key = keyOf( error );
	seen[ key ] = ( seen[ key ] || 0 ) + 1;
	if ( seen[ key ] > ( baseline[ key ] || 0 ) ) {
		newErrors.push( error );
	}
}

let fixed = 0;
for ( const key of Object.keys( baseline ) ) {
	fixed += Math.max( 0, baseline[ key ] - ( counts[ key ] || 0 ) );
}

const baselined = errors.length - newErrors.length;
console.log(
	`TypeScript found ${ errors.length } error(s): ${ baselined } in the baseline, ${ newErrors.length } new.`
);

if ( fixed > 0 ) {
	const note = `${ fixed } baseline error(s) no longer occur. Run "npm run typecheck:js:baseline" and commit typecheck-js-baseline.json to lock in the fix.`;
	console.log( IN_CI ? `::notice title=TypeScript baseline::${ note }` : note );
}

if ( newErrors.length > 0 ) {
	console.log( '\nNew type errors:\n' );
	newErrors.forEach( ( error ) => console.log( format( error ) ) );
	console.log(
		'\nFix these, or if one is intended, add a JSDoc type or a // @ts-expect-error comment explaining why.'
	);
	process.exit( 1 );
}
