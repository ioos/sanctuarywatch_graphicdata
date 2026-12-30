// Dark enough to read on white and on light gray (at least 4.5:1).
export const FIGURE_INFO_COLOR = 'rgba(68, 68, 68, 0.85)';
export const FIGURE_INFO_TOOLTIP_CSS = `
        .figure-info-link-with-tooltip { position: relative; display: inline-flex; }
        .figure-info-link-with-tooltip .figure-info-tooltip {
            visibility: hidden; position: absolute; z-index: 1002; inset-block-start: calc(100% + 4px);
            left: 50%; transform: translateX(-50%); width: max-content; max-width: min(20rem, 48vw); box-sizing: border-box;
            padding: .35rem .55rem; border: 1px solid currentColor; border-radius: 4px;
            background: Canvas; color: CanvasText; font-size: .9em; overflow-wrap: anywhere; pointer-events: none;
        }
        .figure-info-link-with-tooltip a:focus-visible + .figure-info-tooltip { visibility: visible; }
        @media (hover: hover) {
            .figure-info-link-with-tooltip a:hover + .figure-info-tooltip { visibility: visible; }
        }
`;

export const CONDENSED_FIGURE_RESOURCE_CSS = `
        .figure-info-resources { display: contents; }
        .figure-info-resources a {
            display: inline-flex; align-items: center; gap: 4px;
            color: ${FIGURE_INFO_COLOR}; font-size: .8em; text-decoration: none; white-space: nowrap;
        }
        ${FIGURE_INFO_TOOLTIP_CSS}
`;

export function figureResourcesAreCondensed(doc) {
    const setting = 'meta[name="graphic-data-condense-figure-resource-links"][content="1"]';
    for (let current = doc; current; current = current.defaultView?.frameElement?.ownerDocument) {
        if (current.querySelector(setting)) return true;
    }
    return false;
}

export const FIGURE_INFO_BAR_CSS = `
        .figure-info-bar { width: 100%; container: figure-info / inline-size; }
        .figure > .separator > hr,
        .graphic-data-scene-root-modal .tab-pane > .separator > hr { margin-block-end: 0; }
        .graphic-data-scene-root-modal .tab-pane > .separator + .figure { margin-block-start: 0 !important; }
        .separator + .figure-info-bar,
        .figure-info-bar-first,
        .graphic-data-scene-root-modal .tab-pane > .separator + .figure > .figure-info-bar { padding-block-start: 15px; }
        .figure-info-layout {
            display: flex; align-items: center; gap: 12px;
        }
        .figure-info-controls {
            display: flex; flex: 1; flex-wrap: wrap; min-width: 0;
            align-items: center; justify-content: flex-end; gap: inherit;
        }
        .figure-info-actions { display: contents; }
        ${CONDENSED_FIGURE_RESOURCE_CSS}
        .figure-info-index { text-align: left; white-space: nowrap; }
        .figure-resource-bar {
            display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between;
            gap: 8px 16px; margin-block: 15px; padding: 10px;
            border: 1px solid lightgrey; border-radius: 6px; background: #e3e3e354;
            font-size: 1rem;
        }
        .figure-resource-bar a {
            display: inline-flex; align-items: baseline; gap: 4px;
            min-width: 0; overflow-wrap: anywhere; text-decoration: none; font-size: inherit;
        }
        .figure-resource-bar svg { flex: none; }
        .figure-resource-bar .figure-info-data { margin-inline-start: auto; }
        @media (max-width: 768px) {
            .figure-resource-bar { justify-content: center; font-size: .9rem; }
            .figure-resource-bar a { text-align: center; }
            .figure-resource-bar .figure-info-data { margin-inline-start: 0; }
        }
        @container figure-info (max-width: 36rem) {
            .figure-info-layout {
                align-items: flex-start;
                gap: clamp(2px, 1.35cqi, 8px);
                font-size: min(1rem, 4cqi);
            }
            .figure-info-controls {
                align-items: flex-start;
                flex-wrap: nowrap;
                column-gap: clamp(3px, 1.65cqi, 10px);
            }
            .figure-info-controls svg { width: 1em; height: 1em; }
            .figure-info-controls .figure-info-close { margin-inline-end: 0 !important; }
        }
`;

export function ensureFigureInfoBarStyles(doc) {
    if (doc.getElementById('graphic-data-figure-info-bar-styles')) return;
    const style = doc.createElement('style');
    style.id = 'graphic-data-figure-info-bar-styles';
    style.textContent = FIGURE_INFO_BAR_CSS;
    doc.head.append(style);
}

function resourceIcon(path) {
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="${path}"/>
    </svg>`;
}

export const FIGURE_RESOURCE_ICONS = {
    source: resourceIcon('M8 5H5v16h14V5h-3M8 3h8v4H8zM8 11h.01M11 11h5M8 15h.01M11 15h5M8 18h.01M11 18h5'),
    data: resourceIcon('M4 6a8 3 0 1 0 16 0 8 3 0 1 0 -16 0M4 6v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'),
};

function addFigureLinkTooltip(link, text, id) {
    if (typeof text !== 'string' || !text.trim()) return;
    const doc = link.ownerDocument;
    const tooltip = doc.createElement('span');
    tooltip.id = id;
    tooltip.className = 'figure-info-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.textContent = text.trim();
    link.setAttribute('aria-describedby', id);
    const anchor = doc.createElement('span');
    anchor.className = 'figure-info-link-with-tooltip';
    link.before(anchor);
    anchor.append(link, tooltip);
}

let resourceTooltipID = 0;

export function createFigureResourceLinks(doc, baseURL, { sourceURL, sourceText, dataURL, dataText }, condensed = false) {
    const resources = doc.createElement('div');
    resources.className = condensed ? 'figure-info-resources' : 'figure-resource-bar';
    for (const [label, href, linkText, className, icon, condensedIcon] of [
        ['About', sourceURL, sourceText, 'figure-info-source', FIGURE_RESOURCE_ICONS.source,
            'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-8h.01'],
        ['View Data', dataURL, dataText, 'figure-info-data', FIGURE_RESOURCE_ICONS.data,
            'M3 4h18v16H3zM3 10h18M9 10v10M15 10v10'],
    ]) {
        if (typeof href !== 'string' || !href.trim()) continue;
        let url;
        try {
            url = new URL(href, baseURL);
        } catch {
            continue;
        }
        if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;

        const link = doc.createElement('a');
        link.className = condensed ? className : `${className} gray-bar-links`;
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.innerHTML = condensed ? resourceIcon(condensedIcon) : icon;
        const text = doc.createElement('span');
        text.textContent = !condensed && typeof linkText === 'string' && linkText.trim() ? linkText.trim() : label;
        link.append(text);
        resources.append(link);
        if (condensed) addFigureLinkTooltip(link, linkText, `figure-resource-tooltip-${++resourceTooltipID}`);
    }
    return resources;
}
