# IRON CLAN — Fitness & Nutrition

Privacy-first Apple Health-inspired workout, attendance calendar, sleep recovery, and nutrition tracking web app (`ironclan97`), deployable statically on Vercel.

## Key Features
- **Summary & Workout Tracker:** Daily split selector (`MON–SUN`), progressive overload history (`Last` weight/reps, `🏆 PR` highlights, volume/weight charts), set types (`W` working, `WU` warm-up, `D` drop), superset tags, per-exercise rest timer memory, and 21 animated SVG form guides.
- **Live Clock & Attendance Calendar:** Live local clock synced across midnight & tab switches (`visibilitychange`), 1-tap Check-In / Check-Out with elapsed duration, color + symbol status badges (`✓` Worked Out, `◐` Rest Day, `▪` Busy/Work, `!` Missed), month/year jump, 91-day consistency heatmap, missed-reason analytics, and `.CSV` / `.ICS` export.
- **Sleep & Recovery:** Cross-midnight Slept Time → Wake-Up Time calculator, 7-day bedtime consistency score, recovery/deload advisories, and XP rewards.
- **Nutrition & Indian Food Database:** Unified Mifflin-St Jeor calorie & configurable protein (`1.6–2.0 g/kg`) calculation shared with Smart Planner, Indian + global food search, strict allergy hard-filtering, hydration tracker, body weight trend sparkline, and 7-day grocery list generator.
- **Gamification & Backups:** Level 1–8 ranks with anti-cheat set caps and XP history, versioned schema (`v3`) local storage with `try/catch` protection, Undo toasts, JSON export reminder, and validated Merge vs. Replace backup restore.
- **Offline PWA & Accessibility:** `manifest.json` + `sw.js` offline caching, pinch-zoom enabled, `44×44px` touch targets, modal focus trap + `Esc` close + focus return, and `prefers-reduced-motion` support.

## Verification
```bash
node tests/unit.test.js
```
