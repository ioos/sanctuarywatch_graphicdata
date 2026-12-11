#!/usr/bin/env node

/**
 * Script to extract and lint JavaScript code embedded in PHP files
 */

const fs = require('fs');
const path = require('path');
const { ESLint } = require('eslint');
const { glob } = require('glob');

// Configuration
const TEMP_DIR = path.join(__dirname, '.eslint-temp');
const EXCLUDE_PATTERN = 'plugins/graphic_data_plugin/admin/exopite-simple-options/**';

// <script> blocks left out because they contain PHP tags (file:line).
const skippedBlocks = [];

/**
 * Extract JavaScript from PHP files
 * Looks for:
 * 1. <script> tags
 * 2. Inline event handlers (onclick, onload, etc.)
 * 3. wp_enqueue_script inline scripts
 */
function extractJavaScriptFromPHP(phpContent, filePath) {
  const jsBlocks = [];

  // Ranges of PHP code (<?php ... ?>). Markup inside them is part of a PHP string
  // (echo, sprintf, heredoc) and is not JavaScript as written.
  const phpRanges = [];
  const phpRegex = /<\?(?:php|=)?[\s\S]*?(?:\?>|$)/g;
  let phpMatch;
  while ((phpMatch = phpRegex.exec(phpContent)) !== null) {
    phpRanges.push([phpMatch.index, phpMatch.index + phpMatch[0].length]);
    if (phpMatch[0].length === 0) {
      phpRegex.lastIndex++;
    }
  }
  const inPhp = (index) => phpRanges.some(([start, end]) => index >= start && index < end);

  // Extract from <script> tags
  const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = scriptRegex.exec(phpContent)) !== null) {
    if (inPhp(match.index)) {
      continue;
    }
    const attributes = match[1];
    const jsCode = match[2];
    // JSON and template blocks are not JavaScript.
    const type = (attributes.match(/\stype=["']([^"']+)["']/i) || [])[1];
    if (type && !/^(text\/javascript|module)$/i.test(type)) {
      continue;
    }
    // Code with PHP tags in it is only valid once PHP has run, so it cannot be parsed here.
    if (/<\?(php|=)/.test(jsCode)) {
      skippedBlocks.push(`${path.relative(__dirname, filePath)}:${(phpContent.substring(0, match.index).match(/\n/g) || []).length + 1}`);
      continue;
    }
    if (jsCode.trim()) {
      // Calculate line number where this script starts
      const beforeScript = phpContent.substring(0, match.index);
      const lineNumber = (beforeScript.match(/\n/g) || []).length + 1;

      jsBlocks.push({
        code: jsCode,
        line: lineNumber,
        type: 'script-tag'
      });
    }
  }

  // Extract from inline event handlers
  // The closing quote must match the opening one, so quotes of the other kind
  // inside the handler (onclick="confirm('...')") do not end it early.
  const inlineEventRegex = /\s(on\w+)=(["'])([\s\S]*?)\2/gi;
  while ((match = inlineEventRegex.exec(phpContent)) !== null) {
    if (inPhp(match.index)) {
      continue;
    }
    if (/<\?(php|=)/.test(match[3])) {
      continue;
    }
    // Browsers run handler code as a function body (so `return` is allowed).
    const jsCode = match[3].trim()
      ? `window.inlineEventHandler = function () {\n${match[3]}\n};`
      : '';
    if (jsCode) {
      const beforeScript = phpContent.substring(0, match.index);
      const lineNumber = (beforeScript.match(/\n/g) || []).length + 1;

      jsBlocks.push({
        code: jsCode,
        line: lineNumber,
        type: 'inline-handler'
      });
    }
  }

  return jsBlocks;
}

/**
 * Create temporary JS files from extracted code
 */
async function createTempFiles(phpFiles) {
  // Create temp directory if it doesn't exist
  if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
  }

  const tempFiles = [];

  for (const phpFile of phpFiles) {
    const content = fs.readFileSync(phpFile, 'utf8');
    const jsBlocks = extractJavaScriptFromPHP(content, phpFile);

    if (jsBlocks.length > 0) {
      // Create a temp file for this PHP file
      const relativePath = path.relative(__dirname, phpFile);
      const tempFileName = relativePath.replace(/[\/\\]/g, '_').replace('.php', '.js');
      const tempFilePath = path.join(TEMP_DIR, tempFileName);

      // Combine all JS blocks with source mapping comments
      let combinedJs = `/* Extracted from: ${phpFile} */\n\n`;
      jsBlocks.forEach((block, index) => {
        combinedJs += `/* Line ${block.line} - ${block.type} */\n`;
        combinedJs += block.code + '\n\n';
      });

      fs.writeFileSync(tempFilePath, combinedJs);
      tempFiles.push({
        tempPath: tempFilePath,
        originalPath: phpFile
      });
    }
  }

  return tempFiles;
}

/**
 * Clean up temporary files
 */
function cleanup() {
  if (fs.existsSync(TEMP_DIR)) {
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
  }
}

/**
 * Main function
 */
async function main() {
  try {
    console.log('Scanning for PHP files with embedded JavaScript...\n');

    // Find all PHP files
    // Only the Graphic Data plugin and theme.
    const phpFiles = await glob(['plugins/graphic_data_plugin/**/*.php', 'themes/graphic_data_theme/**/*.php'], {
      cwd: __dirname,
      ignore: [
        'node_modules/**',
        'vendor/**',
        EXCLUDE_PATTERN,
        '.eslint-temp/**',
        // Generated by npm run build (render.php is a copy of src/render.php).
        '**/build/**'
      ],
      absolute: true
    });

    console.log(`Found ${phpFiles.length} PHP files to scan\n`);

    // Extract JS and create temp files
    const tempFiles = await createTempFiles(phpFiles);

    if (tempFiles.length === 0) {
      console.log('No embedded JavaScript found in PHP files.');
      cleanup();
      return;
    }

    console.log(`Extracted JavaScript from ${tempFiles.length} PHP files\n`);
    console.log('Running ESLint on extracted JavaScript...\n');

    if (skippedBlocks.length) {
      console.log(`Skipped ${skippedBlocks.length} <script> blocks that contain PHP tags:\n  ${skippedBlocks.join('\n  ')}\n`);
    }

    // Run ESLint on temp files. Formatting is not checked: the snippets keep the
    // indentation of the PHP template they sit in, which Prettier cannot judge.
    const eslint = new ESLint({
      overrideConfig: {
        // A <script> in a page shares the browser's global scope (the WordPress
        // preset turns on the Node environment, which would make it module scope).
        env: { node: false, commonjs: false },
        parserOptions: { sourceType: 'script', ecmaFeatures: { globalReturn: false } },
        rules: {
          'prettier/prettier': 'off',
          // Top-level functions in a template's <script> are page globals that
          // markup calls (onclick="..."), so only local variables are checked.
          'no-unused-vars': ['warn', { vars: 'local' }],
          // Inline handlers such as onclick="return confirm('...')" cannot carry
          // an eslint-disable comment; admin/js allows dialogs the same way.
          'no-alert': 'off',
        },
      },
    });
    const results = await eslint.lintFiles([TEMP_DIR + '/**/*.js']);

    // Format results to show original PHP file names
    const formattedResults = results.map(result => {
      const tempFile = tempFiles.find(tf => tf.tempPath === result.filePath);
      if (tempFile) {
        return {
          ...result,
          filePath: tempFile.originalPath + ' (embedded JS)'
        };
      }
      return result;
    });

    // Output results
    const formatter = await eslint.loadFormatter('stylish');
    const resultText = formatter.format(formattedResults);
    console.log(resultText);

    // Calculate totals
    const totalErrors = results.reduce((sum, result) => sum + result.errorCount, 0);
    const totalWarnings = results.reduce((sum, result) => sum + result.warningCount, 0);

    console.log(`\nTotal: ${totalErrors} errors, ${totalWarnings} warnings in PHP files`);

    // Cleanup
    cleanup();

    // Exit with error code if there are errors
    if (totalErrors > 0) {
      process.exit(1);
    }

  } catch (error) {
    console.error('Error:', error);
    cleanup();
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { extractJavaScriptFromPHP, createTempFiles, cleanup };
