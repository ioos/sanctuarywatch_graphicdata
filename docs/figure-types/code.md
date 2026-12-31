---
title: Code
parent: Figure types
nav_order: 8
permalink: /figure-types/code/
---

# Code
{: .no_toc }

A Code figure inserts your own HTML, CSS and JavaScript into a modal window. Use it for anything the other figure types don't cover, most often an embedded video or an interactive tool hosted elsewhere.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Examples from the tutorial

The tutorial has two Code figures:

- **Video** embeds a YouTube video with the iframe code that YouTube's **Share → Embed** gives you.
- **Code Block** draws a turning planet with a script of about 90 lines, without any other software. Edit the figure as an administrator to read its code, which you can use as a starting point.

![The Video figure: an embedded YouTube player]({{ '/assets/images/fig-video.jpg' | relative_url }})

## Who can edit code

Because code runs in visitors' browsers, only **administrators** can write or change it. Other editors see the **HTML/JavaScript Code** field grayed out and read-only, but can still change the figure's other fields.

## Add code

1. Set **Figure type** to **Code**.
2. Paste the code into **HTML/JavaScript Code**. The editor highlights syntax and suggests completions.
3. Preview the figure. The code runs inside the modal window.
4. Save.

For example, to embed a YouTube video so that it fills the width of the window:

```html
<iframe style="width: 100%; height: auto; aspect-ratio: 16 / 9;"
  src="https://www.youtube.com/embed/VIDEO_ID"
  title="YouTube video player" frameborder="0" allowfullscreen></iframe>
```

## Good practice

- **Only use code from sources you trust.** It runs with the same access as the rest of your site.
- **Make it responsive.** Set widths in percentages and use `aspect-ratio` or a fixed height, so the content fits on phones. Check **Preview Figure (Mobile Mode)**.
- **Keep it self-contained.** Code that changes elements outside its own figure can break the page.
- **Prefer an iframe** for third-party tools and dashboards. It keeps their code separate from your site.
- **Give iframes a `title`** that describes the content, for screen reader users.
