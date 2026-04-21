# LevelUP demo deck

Files:
- `levelup-demo-deck.html`: browser-friendly slide deck that can be sent or exported to PDF
- `screenshots/`: visual assets used by the deck

Current status:
- real screenshots have been generated and saved as `.png` files in `docs/demo/screenshots/`
- the demo also has a small data-prep script for the richer walkthrough state used in the screenshots:
  - `levelup-app/scripts/setup-demo-deck-data.mjs`
- screenshot capture script:
  - `levelup-app/scripts/capture-demo-screenshots.mjs`
- rerun both from `levelup-app/` whenever the UI changes or you want to refresh the demo state:

```bash
node scripts/setup-demo-deck-data.mjs
node scripts/capture-demo-screenshots.mjs
```

Suggested sharing workflow:
1. open `docs/demo/levelup-demo-deck.html` in a browser
2. use Print → Save as PDF
3. attach the exported PDF to email
