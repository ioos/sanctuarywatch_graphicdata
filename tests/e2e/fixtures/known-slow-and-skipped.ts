/**
 * Which tests may be slow, and which are skipped on purpose. fixtures/run-notes.ts
 * compares every run with these lists. On GitHub, a slow file that isn't here, or
 * takes longer than it may, gives a warning; a skipped test that isn't here turns
 * the run red, as something is no longer tested.
 */

/** Files that take longer than this many minutes on a device count as slow. */
export const SLOW_FROM = 5;

/**
 * Minutes that a file in specs/ may take on GitHub: somewhat more than the longest
 * time seen in December 2026. Those of the edit forms, except effects and figure,
 * and of chart settings and the subfolder are estimates from a Mac.
 */
export const SLOW: Record<string, { minutes: number; why: string }> = {
    'access/roles.spec.ts': { minutes: 8, why: 'Opens many admin pages as each role; those of the newest WordPress load slower' },
    'blocks/editor.spec.ts': { minutes: 8, why: 'Opens the block editor again for every block, and waits for its preview' },
    'content-transfer/round-trip.spec.ts': { minutes: 25, why: 'Moves whole Instances from one site to another and back' },
    'content-transfer/update-validate.spec.ts': { minutes: 10, why: 'Updates content with imports, and checks what they refuse' },
    'crawl/admin.spec.ts': { minutes: 25, why: 'At night, opens the edit screen of nearly all tutorial content' },
    'figures/chart-settings.spec.ts': { minutes: 10, why: 'Draws a chart in the edit form for every setting' },
    'figures/create.spec.ts': { minutes: 13, why: 'Makes a figure of every kind, and looks at it as a visitor' },
    'figures/life.spec.ts': { minutes: 17, why: 'Changes, copies, replaces and deletes figures' },
    'figures/restore.spec.ts': { minutes: 7, why: 'Opens and saves figures of every kind again' },
    'forms/effects.spec.ts': { minutes: 7, why: 'Saves forms, and looks at the result as a visitor' },
    'forms/figure.spec.ts': { minutes: 12, why: 'Fills in every field of the form, and saves many times' },
    'forms/instance.spec.ts': { minutes: 7, why: 'Fills in every field of the form, and saves many times' },
    'forms/modal.spec.ts': { minutes: 16, why: 'Fills in every field of the longest form, and saves many times' },
    'forms/scene.spec.ts': { minutes: 7, why: 'Fills in every field of the form, and saves many times' },
    'forms/shared.spec.ts': { minutes: 12, why: 'What all forms have in common, one form after another' },
    'frontend/modals.spec.ts': { minutes: 8, why: 'Opens many modals, some of them several times to see what stays in memory' },
    'frontend/scenes.spec.ts': { minutes: 8, why: 'Opens every modal of every kind of scene' },
    'lifecycle/tutorial.spec.ts': { minutes: 12, why: 'Installs and removes the tutorial content' },
    'quality/html.spec.ts': { minutes: 8, why: "Sends every kind of page through the W3C's validator" },
    'setup/subfolder.spec.ts': { minutes: 10, why: 'Goes through the whole site again, in a subfolder' },
    'updates/night/content.spec.ts': { minutes: 25, why: 'Opens, saves and imports the content of older versions after an update' },
    'updates/night/installing.spec.ts': { minutes: 15, why: 'Installs updates, each on a new site of an older version' },
    'tools/figure-reports.spec.ts': { minutes: 11, why: 'Makes reports of many figures, in every format' },
};

/** The devices of playwright.config.ts, by what the nightly run does with them. */
export const DEVICES = {
    desktop: 'computer',
    phone: 'phone',
    tablet: 'tablet',
    touch: 'touchscreen computer',
    ipad: 'current iPad',
    'safari-desktop': 'Safari on a computer',
    'safari-phone': 'Safari on a phone',
    'safari-tablet': 'Safari on a tablet',
    firefox: 'Firefox',
} as const;
export type Device = keyof typeof DEVICES;

const COMPUTERS: Device[] = ['desktop', 'safari-desktop', 'firefox'];
const PHONES: Device[] = ['phone', 'safari-phone'];
const TABLETS: Device[] = ['tablet', 'safari-tablet'];
/** They get the tablet's version of a scene, in the window of a computer. */
const TOUCHSCREENS: Device[] = ['touch', 'ipad'];
const NOT_CHROME: Device[] = ['ipad', 'safari-desktop', 'safari-phone', 'safari-tablet', 'firefox'];

/** Tests that are skipped, as "file › title", by reason. */
export const SKIPPED: { why: string; on: Device[]; tests: string[] }[] = [
    {
        why: 'Only for phones',
        on: [...COMPUTERS, ...TABLETS, ...TOUCHSCREENS],
        tests: [
            'frontend/accessibility.spec.ts › sections on a phone open with the keyboard',
            'frontend/accessibility.spec.ts › tiles on a phone open with the keyboard: a list',
            'frontend/accessibility.spec.ts › tiles on a phone open with the keyboard: sections',
            'frontend/accessibility.spec.ts › sections and tiles on a phone get an outline from the keyboard, not from a tap',
            'frontend/modals.spec.ts › Back closes the full scene on phones',
            'frontend/modals.spec.ts › on a phone, the address of a modal also opens the section of its tile (B93)',
            'frontend/modals.spec.ts › on phones, a modal fills the window and its X is within reach',
            'frontend/scene-block.spec.ts › Back closes the full scene on phones',
            'frontend/scene-block.spec.ts › a section stays open when a phone is turned',
            'frontend/scene-block.spec.ts › sections of a scene stay open on a phone held sideways',
            'frontend/scene-block.spec.ts › tiles of a scene open with the keyboard',
            'frontend/scenes.spec.ts › View Full Scene shows the whole picture on a phone',
            'frontend/scenes.spec.ts › tiles have the colors of their instance',
            'frontend/scenes.spec.ts › turning a phone keeps one tile for each icon',
        ],
    },
    {
        why: 'Phones show tiles, not the scene that this is about',
        on: PHONES,
        tests: [
            'frontend/modal-figure-requests.spec.ts › a modal with more than 24 figures shows them all, and loads them in one go',
            'frontend/scene-hotspot-modal.spec.ts › Frontend: scene hotspot opens the correct modal › clicking the bar chart icon opens the Bar Chart modal',
            'frontend/scenes.spec.ts › Default: the icon without content is dimmed and does nothing',
            'frontend/scenes.spec.ts › Space Base: the icon without content is dimmed and does nothing',
            'frontend/scenes.spec.ts › Space Dome: the icon without content is dimmed and does nothing',
            'frontend/scenes.spec.ts › Space: the icon without content is dimmed and does nothing',
            'frontend/scenes.spec.ts › Table: the icon without content is dimmed and does nothing',
            'frontend/scenes.spec.ts › full screen shows the scene, with its modals, and ends',
            'frontend/scenes.spec.ts › the text button hides and shows the text',
            'frontend/scenes.spec.ts › the text button shows text that starts hidden',
        ],
    },
    {
        why: 'Needs a keyboard',
        on: [...PHONES, ...TABLETS],
        tests: [
            'frontend/modals.spec.ts › Back returns the focus too',
            'frontend/modals.spec.ts › Escape closes a modal',
            'frontend/modals.spec.ts › Escape first closes what is open in a modal',
            'frontend/modals.spec.ts › Tab stays inside an open modal',
            'frontend/modals.spec.ts › after closing a modal, the focus is back on what opened it',
        ],
    },
    {
        why: 'Needs a mouse wheel',
        on: [...PHONES, ...TABLETS],
        tests: [
            'frontend/modals.spec.ts › the page behind a long modal stays where it is',
            'frontend/modals.spec.ts › the page behind a short modal stays where it is',
            'frontend/scene-block.spec.ts › the page behind a short modal stays where it is',
        ],
    },
    {
        why: 'Needs a mouse to point with',
        on: [...PHONES, ...TABLETS, ...TOUCHSCREENS],
        tests: ['frontend/scenes.spec.ts › pointing at an icon or its list entry highlights the icon'],
    },
    {
        why: "About the window or the wide layout of a computer",
        on: [...PHONES, ...TABLETS],
        tests: [
            'frontend/modals.spec.ts › a button leads to the figures where the window does not show them',
            'frontend/scenes.spec.ts › a very narrow window on a computer keeps the title and the scene in view',
            'frontend/scenes.spec.ts › resizing the window keeps the scene in order',
        ],
    },
    {
        why: 'The same on every device, so tested on a computer',
        on: [...PHONES, ...TABLETS, ...TOUCHSCREENS],
        tests: [
            'frontend/modals.spec.ts › people who may edit a modal get links to it',
            'frontend/scene-block.spec.ts › charts that are about to be drawn stop quietly when the modal of a block closes (B89)',
            'frontend/scenes.spec.ts › links open in a new tab if the setting says so',
        ],
    },
    {
        why: 'The same on every device and in every browser, so tested on a computer with Chrome',
        on: ['phone', 'tablet', 'touch', ...NOT_CHROME],
        tests: ['frontend/crawl.spec.ts › every short link leads to its scene, modal and tab'],
    },
    {
        why: 'Only Chrome tells what stays in memory, and it is the same on every device',
        on: ['phone', 'tablet', 'touch', ...NOT_CHROME],
        tests: [
            ...['Image', 'Code-Block', 'Interactive-Bar-Chart', 'Interactive-Line-Chart', 'Table', 'Map', 'Slider', 'Gallery'].map((modal) => `frontend/modals.spec.ts › a closed modal is not kept in memory: ${modal}`),
            ...['Image', 'Bar Chart', 'Table', 'Map'].map((modal) => `frontend/scene-block.spec.ts › a closed modal of a block is not kept in memory: ${modal}`),
        ],
    },
    {
        why: "Reads the clipboard, which only Chrome lets a test do",
        on: NOT_CHROME,
        tests: [
            'frontend/blocks.spec.ts › the code to embed a figure works from a block too',
            'frontend/figures.spec.ts › the code to embed a figure keeps a title with double quotes whole',
            'frontend/figures.spec.ts › the code to embed a figure leads to its standalone page',
            'frontend/modals.spec.ts › a copied figure link opens the same figure',
        ],
    },
    {
        why: 'Only for the scene on a touchscreen',
        on: [...COMPUTERS, ...PHONES],
        tests: ['frontend/scenes.spec.ts › on a touchscreen the icons pulse, and a tap on one opens its modal'],
    },
    {
        why: 'The menu is always open in a wide window',
        on: [...COMPUTERS, ...TOUCHSCREENS],
        tests: ['frontend/site.spec.ts › the menu closes again'],
    },
    {
        why: 'This browser has no full screen',
        on: ['safari-tablet'],
        tests: ['frontend/scenes.spec.ts › full screen shows the scene, with its modals, and ends'],
    },
    {
        why: 'That scene has no such icon',
        on: Object.keys(DEVICES) as Device[],
        tests: ['frontend/scenes.spec.ts › Overview: the icon without content is dimmed and does nothing'],
    },
];
