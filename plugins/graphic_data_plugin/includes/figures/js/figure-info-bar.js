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
        .figure-info-layout, .figure-info-controls {
            display: flex; flex-wrap: wrap; align-items: center; gap: 12px;
        }
        .figure-info-layout { justify-content: space-between; }
        .figure-info-controls { justify-content: flex-end; margin-inline-start: auto; }
        .figure-info-resources, .figure-info-actions { display: contents; }
        ${FIGURE_INFO_TOOLTIP_CSS}
        @container figure-info (max-width: 36rem) {
            .figure-info-layout { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: 8px 12px; }
            .figure-info-bar-first .figure-info-layout { padding-block-start: 5px; }
            .figure-info-controls { display: contents; }
            .figure-info-index { grid-area: 1 / 1; }
            .figure-info-controls > .graphic-data-edit-figure { grid-area: 2 / 1; justify-self: start; }
            .figure-info-resources, .figure-info-actions { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
            .figure-info-resources { grid-area: 1 / 2 / span 2; justify-self: center; }
            .figure-info-resources:empty { display: none; }
            .figure-info-actions { grid-area: 1 / 3 / span 2; justify-self: end; }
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
        ['Source', sourceURL, sourceText, 'figure-info-source', 'M14 3h7v7m0-7-10 10m0-8H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6'],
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
