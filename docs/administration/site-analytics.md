---
title: Site Analytics
parent: Site administration
nav_order: 6
permalink: /site-analytics/
---

# Site Analytics
{: .no_toc }

**Graphic Data → Site Analytics** shows which Scenes, Modals and Figures visitors use, from your Google Analytics 4 (GA4) data, grouped by Instance and labeled with your own content titles. Only administrators can see it.
{: .fs-5 .fw-300 }

1. TOC
{:toc}

---

## Before you start

Site Analytics reads data that the site already sends to Google Analytics, so first set up tracking in [Settings → Advanced]({{ '/settings/#google-analytics-and-tags' | relative_url }}):

1. Enter your **Google Analytics Measurement ID** and **Google Tags Container ID**.
2. Select **Download Container File** and import the container into Google Tag Manager. It sends Graphic Data events (Scene loads, modal windows and tabs opened, figures loaded, links clicked) with the Scene, Modal and Figure IDs as parameters.

## One-time setup

Site Analytics reads reports through a Google Cloud **service account** with read-only access to your GA4 property. The page walks through each step:

1. In the **Google Cloud Console**, select or create a project, and enable the **Google Analytics Data API** under **APIs & Services → Library**.
2. Under **IAM & Admin → Service Accounts**, create a service account. It doesn't need a Google Cloud project role.
3. Open the service account → **Keys → Add key → Create new key → JSON**, and download the key. Keep it private. If your organization blocks key creation, ask your Google Cloud administrator about an approved method.
4. In **GA4 Admin → Property access management**, add the service account's email address with the **Viewer** role.
5. In **GA4 Admin → Data display → Custom definitions**, register the post-ID parameters (by default `sceneID`, `modalID` and `figureID`) as event-scoped custom dimensions. The names are case-sensitive.

## Connect

Under **Google Analytics connection**, enter:

| Field | What to enter |
|:--|:--|
| **GA4 Property ID** | The numeric ID from GA4 **Admin → Property details**. Not the `G-` or `GTM-` ID. |
| **Reported hostname** | Exactly one hostname as GA4 records it, such as `www.example.org`, without `https://` or a path. The content IDs must belong to this WordPress site. |
| **Service-account JSON key** | The key file from step 3. It's stored encrypted and never shown again. Leave it blank to keep the current key. |
| **Post-ID event parameters** | The parameter names registered in step 5, if you changed them. |

Select **Save connection**, then **Test connection**. Saving alone doesn't check access. **Disconnect** removes the saved connection; revoke the key in Google Cloud too if it should no longer work.

## Usage reports

Choose a **Start date**, **End date** and **All instances** or one Instance, then select **Generate reports**.

The results have three sections: **Scene usage**, **Figure usage** and **Content interactions** (such as tabs opened and links clicked). Each has:

- a total and a chart of daily event counts;
- **Most-used content**, a ranked bar list;
- a table of events and users for each item and event, with its **Current instance**. Users overlap between rows, so don't add them up.

IDs that no longer exist on this site, such as deleted content, are shown as *Unmapped*.

Content is grouped by the Instance it belongs to **now**, so moved content counts toward its current Instance. Dates follow the GA4 property's time zone, and the latest data may still be processing. Reports are cached for an hour.
