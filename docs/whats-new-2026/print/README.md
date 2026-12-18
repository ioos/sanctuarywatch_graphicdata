# Newsletter PDF build

`build_pdf.py` makes the PDF edition of the newsletter (`../graphic-data-issue-1.pdf`) from the same text as the web page, `../README.md`. Rebuild the PDF whenever you change the newsletter text or images.

```sh
python3 docs/whats-new-2026/print/build_pdf.py
```

You need Python 3.8 or later and Google Chrome or Chromium. If Chrome isn't found, set `CHROME` to the path of its executable. The script prints how many pages it wrote. It stops with a warning if a page overflowed (see below).

## Files

| File | What it controls |
| --- | --- |
| `build_pdf.py` | Converts `../README.md` to a print page and prints it with headless Chrome. It reads the same Markdown subset as `../index.html`. |
| `layout.json` | This issue's choices: which stories go on which page, height limits for images, the cover text, and the output file name. |
| `print.css` | The look: US Letter pages, the running header and page footer, fonts and spacing. |

The footer text (issue and date) comes from the second line of `../README.md`.

## Change the layout

- **Add a story.** Add its `###` heading to a page in `pages` in `layout.json`, using the heading's id: lowercase, punctuation removed, spaces as hyphens. A new list means a new page. The script stops if a heading in `../README.md` isn't placed on a page, or if a page lists a heading that doesn't exist.
- **A page overflowed.** If the page count is higher than planned, a page ran onto the next sheet. Lower `image_max_height_pt` for the images on that page, or move a story to its own page.
- **Check the result before committing.** Run with `--html print.html` to keep the print page, then open it in Chrome and use **Print** to preview the pages.
