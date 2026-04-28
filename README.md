# Lark Org Chart Docs Add-on Template

This repository is a sanitized public template for a Lark Docs Add-on that renders an interactive organization chart from Lark Base data.

## Features

- Base URL parsing for `baseToken`, `tableId`, and `viewId`
- Settings modal for data source configuration
- Organization tree rendering from flat records
- Expand/collapse direct reports
- Search by person name and jump to the matched node
- Zoom in, zoom out, reset, fit to screen, and drag to pan
- Desktop fullscreen attempt via Docs Add-on host APIs
- Multi-language UI:
  - Chinese
  - English
  - Japanese

## Notes

- `app.json` contains placeholder values. Replace them with your own public app config before uploading.
- `src/data/orgRecords.json` is demo data only.
- The current implementation uses local snapshot data. You can later replace it with live Base fetching logic.

## Project Structure

```text
.
├── app.json
├── package.json
├── src
│   ├── App.tsx
│   ├── index.css
│   ├── index.html
│   ├── index.tsx
│   └── data
│       └── orgRecords.json
├── tsconfig.json
└── webpack.config.js
```

## Install

```bash
npm install
```

## Start

```bash
npm run start
```

## Build

```bash
npm run build
```

## Upload

```bash
npm run upload
```
