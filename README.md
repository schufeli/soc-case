<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <img src=".github/assets/logo.svg" alt="SOC-CASE" height="64">
  </picture>
</p>

<p align="center">
  <strong>A zero-setup, browser-only case notebook for SOC analysts.</strong><br>
  Document the investigation while it happens. Nothing leaves your machine.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-407F82"></a>
  <img alt="Vue 3" src="https://img.shields.io/badge/Vue-3-407F82">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-407F82">
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-407F82">
</p>

---

## Introduction

You've been there. An alert fires, you jump into Defender, Sentinel, Splunk or whatever your EDR of the day is, and you start pulling threads. Sign-in logs, a weird process tree, a phishing mail with a "totally legit" link. Twenty minutes later your notes are spread across an Excel sheet, a Word doc and three unsaved Notepad++ tabs, one of them called `new 14`.

And then someone asks for the report.

**SOC-CASE** fixes exactly that. It's a small web app that sits in a second window next to your security consoles and keeps **one record per investigation**: the timeline of what you did, the IOCs you found, the entities involved and the evidence you collected. It runs entirely in your browser. No server, no account, no install, no infrastructure ticket.

This README walks you through what it does, why it's built the way it is, and how to run it yourself.

## Features

- **Case overview** - All your cases in one dense table, with severity stats, search over title and summary, a severity filter and sortable columns. Create, edit, export or delete a case from its row menu.
- **Timeline** - A chronological log of the investigation, newest first. It starts with the time the incident happened and "Case created", then your Markdown notes, each timestamped the moment you save it. Notes can be edited but never deleted, because a timeline you can quietly rewrite isn't worth much.
- **IOCs** - Indicators typed with **MISP attribute types and categories**. Paste a value and SOC-CASE detects its type and refangs it for you (`hxxps://evil[.]com` becomes `https://evil.com`).
- **Entities** - Accounts, hosts, mailboxes, mail messages, files, processes, IPs, URLs and cloud apps, modelled after the Sentinel / Defender entity types. Each one has a role (victim, compromised, attacker, related) and fields that fit its type.
- **Artifacts** - Collected evidence such as log exports or emails, recorded with name, size and SHA-256.
- **Keyboard first** - Every action works without a mouse. `Alt+1` to `Alt+4` create a note, IOC, entity or artifact from anywhere in a case, and `Ctrl/Cmd+Enter` saves.
- **Split-screen friendly** - Designed for a half-screen pane of around 640px, because that's where it actually lives.
- **Light and dark** - Both themes are first-class and follow your OS by default.
- **Your time zone, or UTC** - Times are stored in UTC and shown either in your local time or in UTC, whichever matches your logs.
- **JSON export** - Export any case as JSON to archive it next to your forensic data.

## Why It's Built This Way

### 1. Your Data Never Leaves The Browser

Case data is stored in your browser's `localStorage`. There is no backend, and the app makes **zero external requests**: no CDN, no analytics, no web fonts and no icon APIs. Everything, the icons included, is bundled at build time. Once loaded, it works fully offline.

That makes SOC-CASE usable in places where cloud case-management tools are a hard no.

### 2. Pasted Content Is Treated As Hostile

Analysts paste attacker-controlled text all day: URLs, command lines, email bodies. SOC-CASE renders all of it as plain text. Markdown notes go through a ProseMirror-based editor that builds the DOM from a fixed schema, drops unknown HTML and has **images and links disabled**. No tracking pixels firing from a phishing mail you pasted in, and no clickable malicious URLs.

### 3. A Companion, Not A Platform

SOC-CASE doesn't try to be your SIEM, your EDR or TheHive. Those tools need servers, accounts and setup. This one is your own working record during the investigation, and nothing more.

## Getting Started

### What You'll Need

- [Node.js](https://nodejs.org/) 24 (the version CI uses)
- [Yarn](https://classic.yarnpkg.com/) 1.x

Or just use the included **Dev Container** (VS Code, GitHub Codespaces), which sets everything up for you.

### Run It Locally

```bash
git clone https://github.com/schufeli/soc-incident.git
cd soc-incident/app
yarn install
yarn dev
```

Open [http://localhost:5173](http://localhost:5173). That's it.

### Build For Production

```bash
cd app
yarn build      # Vite build + type check, output in app/dist
yarn preview    # serve the production build locally
```

The output in `app/dist` is a fully static site. Drop it on any static host (S3 + CloudFront, Nginx, GitHub Pages, an internal file server) and you're done. Since routing happens in the browser, configure your host to fall back to `index.html` for unknown paths.

### Using The Dev Container

Open the repository in VS Code and choose **Reopen in Container**. The container comes with Node, TypeScript and the Vue extension, and it forwards Vite's port `5173` straight to your browser.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt+1` | New timeline note |
| `Alt+2` | Add IOC |
| `Alt+3` | Add entity |
| `Alt+4` | Add artifact |
| `Ctrl/Cmd+Enter` | Save the open dialog |
| `Esc` | Close a dialog (asks first if you have unsaved changes) |

The full list is also in the app under **Settings**.

## Tech Stack

- **[Vue 3](https://vuejs.org/)** with `<script setup>` and TypeScript, built with **[Vite](https://vite.dev/)**
- **[Nuxt UI](https://ui.nuxt.com/)** (Vue mode) and **[Tailwind CSS v4](https://tailwindcss.com/)**
- **[Pinia](https://pinia.vuejs.org/)** for state and **[Vue Router](https://router.vuejs.org/)** with nested routes
- **[VueUse](https://vueuse.org/)** for `localStorage`, color mode and friends
- **[Lucide](https://lucide.dev/)** icons, bundled locally
- **[TipTap / ProseMirror](https://tiptap.dev/)** for the Markdown editor

## Project Structure

```
.
├── .devcontainer/        Dev Container setup
├── .github/assets/       README logos
├── .github/workflows/    Build and deploy pipeline (S3 + CloudFront)
└── app/
    ├── public/           Favicons and logos
    └── src/
        ├── components/   Shared components (case header, modals, table controls, ...)
        ├── composables/  useCurrentCase, useDateTime, useTableFilters
        ├── constants/    Severity, MISP types, entity types and roles
        ├── layouts/      Sidebar + header layout
        ├── stores/       Pinia stores (app settings, cases)
        ├── types/        TypeScript interfaces (Case, Ioc, Entity, TimelineEntry)
        └── views/        Route views, with one child view per case tab
```

## Roadmap

Here's what's planned next:

- **Report generation** - turn a finished case into a report, with no re-typing
- **Complete archive export** - everything about a case in one bundle, ready to store with the forensic data
- **MISP event export** - export the IOCs of a case as a MISP event JSON
- **Evidence analysis tools** - built-in tools for collected evidence, starting with Entra ID sign-in log exports
- **Plugins** - write and install your own analysis tools
- **Entity links and an attack overview** - connect entities and see how the attack unfolded

## Important: Where Your Data Lives

Cases live in your browser's `localStorage`, scoped to the URL you open SOC-CASE on. That means:

- **Clearing your browser data deletes your cases.** Export important cases as JSON regularly.
- **Cases don't sync** between browsers, profiles or machines. That's by design.
- **Anyone with access to your browser profile can read them.** Treat the machine like you'd treat your case notes.

## Security

Found a vulnerability? Please **don't** open a public issue. Report it privately through GitHub's [private vulnerability reporting](https://github.com/schufeli/soc-incident/security/advisories/new) instead, and I'll get back to you as soon as I can.

## Contributing

Issues and pull requests are welcome. A few ground rules keep the project true to its purpose:

- **No external requests.** No CDNs, analytics, remote fonts or icon APIs.
- **No new dependencies** without discussing them in an issue first.
- **Times are stored in UTC** (ISO 8601) and never hard-coded to a locale, date format or time zone.
- **User content is rendered as text**, never through `v-html`.
- **IOC types and categories follow MISP naming.**

For anything bigger than a small fix, please open an issue first so we can talk about the approach.

## License

[MIT](LICENSE) © 2026 Simon Schaufelberger

## Summary

SOC-CASE is the notebook I wanted during investigations: open it in a browser, write down what you're doing while you do it, and end up with one clean record instead of a scavenger hunt through five files. It runs locally and offline, it doesn't trust anything you paste into it, and it stays out of your way.

Happy hunting! 🔍
