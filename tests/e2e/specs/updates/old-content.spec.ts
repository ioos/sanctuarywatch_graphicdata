import { test } from '../../fixtures/playground';
import { expectSavedAsItWas, expectSceneWorks, modalWithChart, sharedSiteOf, updateBoth } from '../../fixtures/updates';

/**
 * Content made by version 1.9.0, after an update to this version (UPD-05):
 * the essentials, on every push. All of it, and how updates are installed, is
 * tested at night: specs/updates/night/.
 */

sharedSiteOf('1.9.0', (site) => updateBoth(site, `${site.dir}.update`));

test('a scene of version 1.9.0 opens, and its modal with a chart', async ({ scene, php }) => {
    await expectSceneWorks(scene, php);
});

test('a chart of version 1.9.0 is the same after it is saved again', async ({ adminPage, php }) => {
    await expectSavedAsItWas(adminPage, php, 'figure', (await modalWithChart(php)).figure);
});
