/** The calculations behind the reference lines of charts, in plotly-utility.js. */
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');

const figures = path.resolve(__dirname, '../../plugins/graphic_data_plugin/includes/figures/js');
const asUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
// A module from a data: URL can't import another by its relative path.
const siteUrls = asUrl(fs.readFileSync(path.join(figures, 'site-urls.js')));
const load = () => import(asUrl(fs.readFileSync(path.join(figures, 'interactive/plotly-utility.js'), 'utf8').replace('../site-urls.js', siteUrls)));

// Missing values as an uploaded CSV file (NA) or a JSON file can have them.
const GAPS = ['NA', null, '', undefined, 'na', ' '];

test('missing values change no mean, standard deviation or percentile', async () => {
	const { computeMean, computePercentile, computeStandardDeviation } = await load();
	const values = [5, 2, 4, 9, 4, 7, 4, 5];
	for (const list of [values, [...GAPS, ...values], values.flatMap((value) => [value, 'NA']), values.map(String)]) {
		assert.equal(computeMean(list), 5);
		assert.equal(computeStandardDeviation(list), 2);
		assert.equal(computePercentile(list, 10).toFixed(6), '3.400000');
		assert.equal(computePercentile(list, 90).toFixed(6), '7.600000');
	}
	assert.equal(computeMean([0, 0, 'NA', 3]), 1);
	assert.equal(computePercentile(['NA', 7], 10), 7);
});

test('without any number there is nothing to draw', async () => {
	const { computeMean, computePercentile, levelLine } = await load();
	for (const list of [[], GAPS, ['a'], undefined]) {
		assert.equal(computeMean(list), undefined);
		assert.equal(computePercentile(list, 10), undefined);
	}
	assert.deepEqual(levelLine([1, 2], undefined, {}), []);
	assert.deepEqual(levelLine([], 5, {}), []);
	assert.deepEqual(levelLine([1, 2], 0, { name: 'Mean' })[0].y, [0, 0]);
});

test('a line reaches from the first to the last value of the x axis, in any order', async () => {
	const { referenceLineX } = await load();
	assert.deepEqual(referenceLineX([2003, 2001, 'NA', 2002], 'date'), [2001, 2003]);
	assert.deepEqual(referenceLineX(['2001', '2003'], 'linear'), [2001, 2003]);
	assert.deepEqual(referenceLineX(['2020-03', '2020-01', '', '2020-02'], 'date'), ['2020-01', '2020-03']);
	assert.deepEqual(referenceLineX(['2020-01-15', '2019-12-31'], 'date'), ['2019-12-31', '2020-01-15']);
	// All names, in their order: the axis takes its order from the line, which is drawn first.
	assert.deepEqual(referenceLineX(['Pear', 'Apple', 'Pear', 'NA', 'Fig'], 'category'), ['Pear', 'Apple', 'Fig']);
	assert.deepEqual(referenceLineX(['Pear', 'Apple'], 'date'), []);
	assert.deepEqual(referenceLineX(undefined, 'date'), []);
});

test('a date has a place between years that are numbers', async () => {
	const { dateAmongYears } = await load();
	const years = ['2001', 2002, 'NA', 2005];
	assert.equal(dateAmongYears('2003-01-01', years), 2003);
	assert.equal(dateAmongYears('2003-07-02', years).toFixed(2), '2003.50');
	assert.equal(dateAmongYears('2004-12-31', years).toFixed(3), '2004.997');
	// Numbers that are no years have no dates between them.
	assert.equal(dateAmongYears('2003-07-02', [1, 2, 3]), '2003-07-02');
	assert.equal(dateAmongYears('', years), '');
});
