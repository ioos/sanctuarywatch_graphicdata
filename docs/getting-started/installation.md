---
title: Installation
parent: Getting started
nav_order: 3
permalink: /installation/
---

# Installation
{: .no_toc }

1. TOC
{:toc}

---

## Before you start

This guide assumes you are comfortable administering WordPress: installing plugins and themes, and adding users. If you're not there yet, the free [Beginner WordPress User course](https://learn.wordpress.org/course/beginner-wordpress-user/) covers the basics.

{: .tip }
> Just want to look around? The [demo site]({{ '/tutorial/' | relative_url }}) runs Graphic Data, with all of the tutorial content, entirely in your browser. Nothing is installed and nothing you change is saved.

## Requirements

Graphic Data is a WordPress **plugin** and a **theme** that are designed to work together.

| Requirement | Details |
|:--|:--|
| WordPress | A recent version of WordPress (6.8 or later). A fresh installation is recommended. |
| Address | WordPress can be at the top of its domain, such as `example.org`, or in a subfolder, such as `example.org/graphicdata`. |
| Permalinks | Any structure except **Plain**, in **Settings → Permalinks**. With Plain, scenes and links to modals and figures don't open. |
| One site | WordPress networks (multisite) aren't supported: sites of a network can overwrite each other's figure files. |
| PHP | PHP 7.4 or later; PHP 8.2 or later is recommended. The demo site runs PHP 8.3. |
| SVG Support plugin | Graphic Data depends on the free [SVG Support](https://wordpress.org/plugins/svg-support/) plugin, which lets WordPress accept the SVG illustrations that scenes are built on. WordPress asks you to install it when you install Graphic Data. |

If the permalinks or a network don't fit, administrators see a notice in the admin area.

Graphic Data is not yet in the wordpress.org plugin and theme directories. Both are distributed from GitHub.

## Install, step by step

1. Set up WordPress.
   - New to this? Here's a [tutorial on installing WordPress](https://learn.wordpress.org/tutorial/how-to-install-wordpress/).
   - If you're trying Graphic Data out, install WordPress on your own computer first. [Local](https://localwp.com/) is a free and easy way to do that.
2. Open the [latest release on GitHub](https://github.com/ioos/sanctuarywatch_graphicdata/releases/latest) and download **graphic_data_plugin.zip** and **graphic_data_theme.zip** from its **Assets**.
3. In WordPress, go to **Plugins → Add Plugin → Upload Plugin**, choose `graphic_data_plugin.zip` and select **Install Now** ([how uploading a plugin works](https://wordpress.org/documentation/article/manage-plugins/#upload-via-wordpress-admin)).
   - WordPress tells you that Graphic Data requires SVG Support. Install and activate SVG Support from the link it gives you, then activate **Graphic Data Plugin**.
   - Until the theme is active, you'll see a notice that the Graphic Data theme isn't running. The next steps fix that.
4. Go to **Appearance → Themes → Add Theme → Upload Theme**, choose `graphic_data_theme.zip`, install it and select **Activate**.
5. Go to **Graphic Data → Settings** and set up your front page and footer. See [Settings]({{ '/settings/' | relative_url }}).

That's it. If your site needs other plugins, install them now.

## Add the tutorial content (optional)

The tutorial content is a small, space-themed example site: three Instances, six Scenes, dozens of Modals, an example of every figure type, three pages and an About page. It's the quickest way to see what each setting does.

Go to **Graphic Data → Settings → Tutorial** and install it. When you're finished with it, remove it from the same tab.

{: .warning }
Removing the tutorial content permanently deletes all of it, including any changes you made to it. It also clears the front page introduction, the site-wide footer and the front page code block on the Settings page.

The tutorial examples are described in [Tour the tutorial content]({{ '/tutorial/' | relative_url }}).

## Updates

Graphic Data checks GitHub for new releases. When one is available, the plugin and theme appear under **Dashboard → Updates** and on the **Plugins** and **Themes** screens like any other update. Release notes are on the [Releases page](https://github.com/ioos/sanctuarywatch_graphicdata/releases).

**Update the plugin and the theme together.** They use each other's scripts, so scenes can stay empty while one of them is older. If the versions differ, administrators see a notice that says which one to update. Back up the database first, as before any update.

WordPress can also install updates by itself: select **Enable auto-updates** for the plugin on the **Plugins** screen, and for the theme in its details on the **Themes** screen. This works from the first version after 1.13.0. In earlier versions nothing is installed, even if it is switched on, so start that update yourself.

{: .note }
After an update that changes how interactive figures are drawn, you can rebuild every figure's standalone HTML in one step. See [Content Transfer → Rebuild standalone figure HTML]({{ '/content-transfer/#rebuild-standalone-figure-html' | relative_url }}).

## Using the plugin without the theme

The plugin can run under another theme, for example to place Graphic Data blocks in the pages of an existing site. Without the Graphic Data theme there are no scene pages or front page tiles. The plugin creates a placeholder Instance Type, Instance, Scene and Modal so that figures can still be created and inserted with [blocks]({{ '/blocks/' | relative_url }}).

## Uninstalling

When you deactivate the Graphic Data plugin, WordPress asks whether all of its data and images should be permanently deleted if the plugin is later deleted.

- Choose **OK** to delete all Graphic Data content, settings, data files and images when the plugin is deleted.
- Choose **Cancel** to keep everything, so you can reinstall later and pick up where you left off.

Deactivating alone never deletes anything. To keep a copy of your content before deleting the plugin, export it with [Content Transfer]({{ '/content-transfer/' | relative_url }}).
