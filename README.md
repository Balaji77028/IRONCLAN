# IRON CLAN — Train. Plan. Recover.

Privacy-first Apple Health-inspired workout, attendance calendar, sleep recovery, and nutrition tracking web app (`ironclan97`), deployable statically on Vercel.

## Versions
| Version | Where | Notes |
| --- | --- | --- |
| **5.3** (live) | `main` | Greeting follows the time of day, each sleep saved under its own night with naps, Excel import in Money, one water glass on Home and Nutrition |
| **5.2** | branch `release/version-5.2` | Plan redesign, checklists, money accounts, CSV import and export, one colour theme on every tab, typing boxes open at the top of a phone screen, Home in the middle of the tab bar, first-time welcome that fills the Gym Pass |
| **5** | branch `release/version-5` (commit `54898fc`) | Today and Plan screens, 2D muscle map, set logger, focus timer, aurora theme |
| **4** | branch `backup/version-4` (commit `859e2cf`) | The app before the planner update |

**Go back to an older version (fastest):** Vercel → project `ironclans` → Deployments → open the version you want → Instant Rollback.
**Go back in code:** restore the files from that version's branch.
Saved data is safe both ways: each update keeps a second copy of the planner on the device, and an untouched copy of the data from before the update.

## Files added in version 5
| File | What it does |
| --- | --- |
| `planner.js` | Today and Plan screens, quick add, muscle map, set logger, focus timer |
| `planner.css` | Theme, side rail on laptops, styles for the new screens |
| `excel.js` | Reads .xlsx and .xls bank statements on the device |
| `muscles.js` | 2D muscle figure, front and back (MIT, credit inside the file) |
| `aurora.js` | The aurora sky; it moves only on the Today screen |
| `fonts/` | Outfit font (SIL Open Font License, see `fonts/OFL.txt`) |

## Key Features
- **Summary & Workout Tracker:** Daily split selector (`MON–SUN`), progressive overload history (`Last` weight/reps, `🏆 PR` highlights, volume/weight charts), set types (`W` working, `WU` warm-up, `D` drop), superset tags, per-exercise rest timer memory, and 21 animated SVG form guides.
- **Live Clock & Attendance Calendar:** Live local clock synced across midnight & tab switches (`visibilitychange`), 1-tap Check-In / Check-Out with elapsed duration, color + symbol status badges (`✓` Worked Out, `◐` Rest Day, `▪` Busy/Work, `!` Missed), month/year jump, 91-day consistency heatmap, missed-reason analytics, and `.CSV` / `.ICS` export.
- **Sleep & Recovery:** Cross-midnight Slept Time → Wake-Up Time calculator, 7-day bedtime consistency score, recovery/deload advisories, and XP rewards.
- **Nutrition & Indian Food Database:** Unified Mifflin-St Jeor calorie & configurable protein (`1.6–2.0 g/kg`) calculation shared with Smart Planner, Indian + global food search, strict allergy hard-filtering, hydration tracker, body weight trend sparkline, and weekly meal ingredients list.
- **Gamification & Backups:** Level 1–8 ranks with anti-cheat set caps and XP history, versioned schema (`v3`) local storage with `try/catch` protection, Undo toasts, JSON export reminder, and validated Merge vs. Replace backup restore.
- **Offline PWA & Accessibility:** `manifest.json` + `sw.js` offline caching, pinch-zoom enabled, `44×44px` touch targets, modal focus trap + `Esc` close + focus return, and `prefers-reduced-motion` support.

## Verification
```bash
node tests/unit.test.js
```
