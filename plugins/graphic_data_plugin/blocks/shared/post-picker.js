/**
 * Post picker shared by the Graphic Data blocks. Offers three ways to choose
 * one post: a dropdown of every post, a search by title or ID, and (where the
 * post type has parents) a dropdown narrowed by Instance, Scene and Modal.
 */
import { useState } from '@wordpress/element';
import { useSelect } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import {
	SelectControl,
	SearchControl,
	RadioControl,
	Button,
	Spinner,
} from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';

import './post-picker.css';

const MAX_RESULTS = 50;

const LEVEL_LABELS = {
	instance: __('Instance', 'graphic-data-plugin'),
	scene: __('Scene', 'graphic-data-plugin'),
	modal: __('Modal', 'graphic-data-plugin'),
};

const ALL_LABELS = {
	instance: __('All instances', 'graphic-data-plugin'),
	scene: __('All scenes', 'graphic-data-plugin'),
	modal: __('All modals', 'graphic-data-plugin'),
};

const PLACEHOLDERS = {
	instance: __('Select an Instance…', 'graphic-data-plugin'),
	scene: __('Select a Scene…', 'graphic-data-plugin'),
	modal: __('Select a Modal…', 'graphic-data-plugin'),
	figure: __('Select a Figure…', 'graphic-data-plugin'),
};

const METHOD_LABELS = {
	instance: __('Choose an instance by', 'graphic-data-plugin'),
	scene: __('Choose a scene by', 'graphic-data-plugin'),
	modal: __('Choose a modal by', 'graphic-data-plugin'),
	figure: __('Choose a figure by', 'graphic-data-plugin'),
};

/**
 * Parents of each post type, outermost first, and the REST field that holds
 * the parent's ID. These are the same fields the admin list filters use.
 */
const PARENTS = {
	instance: [],
	scene: [{ type: 'instance', field: 'scene_location' }],
	modal: [
		{ type: 'instance', field: 'modal_location' },
		{ type: 'scene', field: 'modal_scene' },
	],
	figure: [
		{ type: 'instance', field: 'location' },
		{ type: 'scene', field: 'figure_scene' },
		{ type: 'modal', field: 'figure_modal' },
	],
};

/**
 * Lists are fetched with only the fields needed here; figures are large.
 * @param {*} postType
 */
const listQuery = (postType) => ({
	per_page: -1,
	status: 'publish',
	orderby: 'title',
	order: 'asc',
	// Choosing a post must not require permission to edit its parents.
	context: 'view',
	_fields: [
		'id',
		'title',
		...PARENTS[postType].map(({ field }) => field),
		...(postType === 'instance' ? ['instance_status'] : []),
		...(postType === 'figure' ? ['figure_path'] : []),
	].join(','),
});

/**
 * Plain-text title of a REST post.
 * @param {*} post
 */
export function getPostTitle(post) {
	return (
		decodeEntities(
			String(post?.title?.rendered || '').replace(/(<([^>]+)>)/gi, '')
		).trim() || __('Untitled', 'graphic-data-plugin')
	);
}

const defaultLabel = (post) => `(id:${post.id}) - ${getPostTitle(post)}`;

const normalize = (text) =>
	text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * A search word as an ID: "123", "#123" and "id:123" all give "123".
 * @param {*} word
 */
const toIdText = (word) => word.replace(/^\(?(?:id:|#)/, '').replace(/\)$/, '');

/**
 * True if the word is the start of the post's ID.
 * @param {*} post
 * @param {*} word
 */
const matchesId = (post, word) => {
	const idText = toIdText(word);
	return idText !== '' && String(post.id).startsWith(idText);
};

/**
 * All published posts of a type, title order: null while loading, [] on failure.
 * @param {*} postType
 * @param {*} enabled
 */
export function usePosts(postType, enabled = true) {
	return useSelect(
		(select) => {
			if (!enabled) {
				return null;
			}
			const args = ['postType', postType, listQuery(postType)];
			const records = select('core').getEntityRecords(...args);
			if (records) {
				return records;
			}
			return select('core').hasFinishedResolution(
				'getEntityRecords',
				args
			)
				? []
				: null;
		},
		[postType, enabled]
	);
}

/**
 * True if the post belongs to every ancestor chosen in `filters` ({ type: ID }).
 * @param {*} post
 * @param {*} postType
 * @param {*} filters
 */
const matchesFilters = (post, postType, filters) =>
	PARENTS[postType].every(
		({ type, field }) =>
			!filters[type] || Number(post[field]) === filters[type]
	);

/**
 * @param {Object}   props
 * @param {string}   props.postType instance, scene, modal or figure.
 * @param {string}   props.label    Label of the picker.
 * @param {Array}    props.posts    Posts from usePosts(), already filtered by the block if it needs to.
 * @param {number}   props.value    Selected post ID, 0 for none.
 * @param {Function} props.onChange Called with the new post ID.
 * @param {Function} props.getLabel Label of a post in the lists.
 */
export default function PostPicker({
	postType,
	label,
	posts,
	value,
	onChange,
	getLabel = defaultLabel,
}) {
	const [method, setMethod] = useState('all');
	const [search, setSearch] = useState('');
	const [filters, setFilters] = useState({});

	const parents = PARENTS[postType];
	const filtering = method === 'filter';
	// PARENTS lists at most three parents, so the hooks are called unconditionally.
	const has = (type) => parents.some((parent) => parent.type === type);
	const parentPosts = {
		instance: usePosts('instance', filtering && has('instance')),
		scene: usePosts('scene', filtering && has('scene')),
		modal: usePosts('modal', filtering && has('modal')),
	};

	if (!posts) {
		return <Spinner />;
	}

	const selectedId = Number(value) || 0;
	const selectedPost = posts.find(({ id }) => id === selectedId);

	const changeMethod = (next) => {
		// Start from where the selected post sits.
		if (next === 'filter' && selectedPost) {
			setFilters(
				Object.fromEntries(
					parents.map(({ type, field }) => [
						type,
						Number(selectedPost[field]) || 0,
					])
				)
			);
		}
		setMethod(next);
	};

	// A parent that no longer exists cannot be shown in its dropdown, so ignore it.
	const activeFilters = Object.fromEntries(
		parents.map(({ type }) => {
			const id = filters[type] || 0;
			const list = parentPosts[type];
			return [
				type,
				!list || list.some((post) => post.id === id) ? id : 0,
			];
		})
	);

	const changeFilter = (index, id) => {
		const next = { ...activeFilters, [parents[index].type]: id };
		// Keep a narrower choice only if it still belongs to the wider ones.
		parents.slice(index + 1).forEach(({ type }) => {
			const post = (parentPosts[type] || []).find(
				(candidate) => candidate.id === next[type]
			);
			if (!post || !matchesFilters(post, type, next)) {
				next[type] = 0;
			}
		});
		setFilters(next);
	};

	const listed = filtering
		? posts.filter((post) => matchesFilters(post, postType, activeFilters))
		: posts;

	// The selected post stays in the dropdown even when the filters exclude it.
	const selectedIsListed =
		!selectedId || listed.some(({ id }) => id === selectedId);
	const options = [
		{ label: PLACEHOLDERS[postType], value: 0 },
		...(selectedIsListed
			? []
			: [
					{
						label: sprintf(
							/* translators: %s: post title. */
							__('%s (current selection)', 'graphic-data-plugin'),
							selectedPost
								? getLabel(selectedPost)
								: `(id:${selectedId})`
						),
						value: selectedId,
					},
				]),
		...listed.map((post) => ({ label: getLabel(post), value: post.id })),
	];

	const isExactId = (post) =>
		words.length === 1 && String(post.id) === toIdText(words[0]);
	const words = normalize(search).split(/\s+/).filter(Boolean);
	const results = words.length
		? posts
				.filter((post) => {
					const title = normalize(getPostTitle(post));
					return words.every(
						(word) => title.includes(word) || matchesId(post, word)
					);
				})
				// The post with exactly this ID comes first, so MAX_RESULTS cannot hide it.
				.sort((a, b) => Number(isExactId(b)) - Number(isExactId(a)))
		: [];

	let status = '';
	if (method === 'search' && words.length) {
		status =
			results.length > MAX_RESULTS
				? sprintf(
						/* translators: 1: number shown, 2: number found. */
						__(
							'Showing the first %1$d of %2$d matches. Add words to narrow the search.',
							'graphic-data-plugin'
						),
						MAX_RESULTS,
						results.length
					)
				: sprintf(
						/* translators: %d: number of matching posts. */
						_n(
							'%d match',
							'%d matches',
							results.length,
							'graphic-data-plugin'
						),
						results.length
					);
	} else if (filtering) {
		status = sprintf(
			/* translators: %d: number of matching posts. */
			_n('%d match', '%d matches', listed.length, 'graphic-data-plugin'),
			listed.length
		);
	}

	return (
		<div className="graphic-data-post-picker">
			<RadioControl
				className="graphic-data-post-picker__methods"
				label={METHOD_LABELS[postType]}
				selected={method}
				options={[
					{
						label: __('Full list', 'graphic-data-plugin'),
						value: 'all',
					},
					{
						label: __('Title or ID search', 'graphic-data-plugin'),
						value: 'search',
					},
					...(parents.length
						? [
								{
									label: sprintf(
										/* translators: %s: list of post types, such as "Instance, Scene". */
										__(
											'Filter (%s)',
											'graphic-data-plugin'
										),
										parents
											.map(
												({ type }) => LEVEL_LABELS[type]
											)
											.join(', ')
									),
									value: 'filter',
								},
							]
						: []),
				]}
				onChange={changeMethod}
			/>

			{filtering && (
				<div className="graphic-data-post-picker__filters">
					{parents.map(({ type }, index) =>
						parentPosts[type] ? (
							<SelectControl
								key={type}
								label={LEVEL_LABELS[type]}
								value={activeFilters[type]}
								options={[
									{ label: ALL_LABELS[type], value: 0 },
									...parentPosts[type]
										.filter((post) =>
											matchesFilters(
												post,
												type,
												activeFilters
											)
										)
										.map((post) => ({
											label: defaultLabel(post),
											value: post.id,
										})),
								]}
								onChange={(id) =>
									changeFilter(index, Number(id))
								}
								__nextHasNoMarginBottom
								__next40pxDefaultSize
							/>
						) : (
							<Spinner key={type} />
						)
					)}
				</div>
			)}

			{method === 'search' ? (
				<>
					<SearchControl
						label={__(
							'Search by title or post ID',
							'graphic-data-plugin'
						)}
						placeholder={__(
							'Search by title or post ID',
							'graphic-data-plugin'
						)}
						value={search}
						onChange={setSearch}
						__nextHasNoMarginBottom
					/>
					{selectedId > 0 && (
						<p className="graphic-data-post-picker__status">
							{sprintf(
								/* translators: %s: post title. */
								__('Selected: %s', 'graphic-data-plugin'),
								selectedPost
									? getLabel(selectedPost)
									: `(id:${selectedId})`
							)}{' '}
							<Button variant="link" onClick={() => onChange(0)}>
								{__('Clear', 'graphic-data-plugin')}
							</Button>
						</p>
					)}
				</>
			) : (
				<SelectControl
					label={label}
					value={selectedId}
					options={options}
					onChange={(id) => onChange(Number(id))}
					__nextHasNoMarginBottom
					__next40pxDefaultSize
				/>
			)}

			<p className="graphic-data-post-picker__status" role="status">
				{status}
			</p>

			{method === 'search' && results.length > 0 && (
				<ul className="graphic-data-post-picker__results">
					{results.slice(0, MAX_RESULTS).map((post) => (
						<li key={post.id}>
							<Button
								isPressed={post.id === selectedId}
								onClick={() => onChange(post.id)}
							>
								{getLabel(post)}
							</Button>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
