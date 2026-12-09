export const FIGURE_INFO_COLOR = 'rgba(68, 68, 68, 0.7)';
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

export const FIGURE_INFO_BAR_CSS = `
        .figure-info-bar { width: 100%; container: figure-info / inline-size; }
        .figure > .separator > hr { margin-block-end: 0; }
        .separator + .figure-info-bar, .figure-info-bar-first { padding-block-start: 30px; }
        .figure-info-layout {
            display: flex; align-items: center; gap: 12px;
        }
        .figure-info-controls {
            display: flex; flex: 1; flex-wrap: wrap; min-width: 0;
            align-items: center; justify-content: flex-end; gap: inherit;
        }
        .figure-info-resources, .figure-info-actions { display: contents; }
        .figure-info-index { text-align: left; white-space: nowrap; }
        ${FIGURE_INFO_TOOLTIP_CSS}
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
            .figure-info-bar .figure-info-tooltip { left: 0; transform: none; }
        }
`;

export function ensureFigureInfoBarStyles(doc) {
    if (doc.getElementById('graphic-data-figure-info-bar-styles')) return;
    const style = doc.createElement('style');
    style.id = 'graphic-data-figure-info-bar-styles';
    style.textContent = FIGURE_INFO_BAR_CSS;
    doc.head.append(style);
}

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

export function createFigureResourceLinks(doc, baseURL, figureKey, { sourceURL, sourceText, dataURL, dataText }) {
    const resources = doc.createElement('div');
    resources.className = 'figure-info-resources';
    for (const [label, href, hoverText, className, iconPath] of [
        ['About', sourceURL, sourceText, 'figure-info-source', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-8h.01'],
        ['View Data', dataURL, dataText, 'figure-info-data', 'M3 4h18v16H3zM3 10h18M9 10v10M15 10v10'],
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
        link.className = className;
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.cssText = 'display:inline-flex;align-items:center;gap:4px;text-decoration:none;font-size:.8em;white-space:nowrap';
        link.style.color = FIGURE_INFO_COLOR;
        link.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path d="${iconPath}"/>
        </svg>`;
        link.append(label);
        resources.append(link);
        addFigureLinkTooltip(link, hoverText, `${className}-${figureKey}`);
    }
    return resources;
}
