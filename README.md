# Speedway score card

A phone web app for scoring British Premiership speedway meetings. It works offline once it has been opened with a signal.

## Update the line-ups for everyone

Edit `teams.txt` on GitHub and commit. Phones pick it up the next time the app opens with a signal. Nothing else needs changing.

Each team is its name, riders 1 to 6, then `RS` for the rising star:

```
Ipswich
1 Tobiasz Musielak 8.08
2 Danny King 7.35
```

The first line, starting with `#`, is shown in the app as the issue and date. You can change one team and leave the rest.

To change one phone only, use "Update line-ups" on the New meeting screen, or Menu > Team line-ups, and paste the same text. It can also read text copied from the green sheet PDF. A pasted team is used until that team changes in `teams.txt`.

## Change the app

There is no build step. Run it with `python3 -m http.server` and open http://localhost:8000.

- `js/rules.js`: heat table, gates, points and rule warnings
- `js/lineups.js`: reads line-ups
- `js/app.js`: the screens
- `style.css`: every screen colour is in two lists at the top, one light and one dark
- `js/summary.js`: the summary picture
- `js/teamlook.js` and `logos/`: team colours and logos. The logos belong to the clubs
- `fonts/`: Barlow and Barlow Condensed, free to use under the licence in `fonts/OFL.txt`

The version number people see is `APP_VERSION` near the top of `js/app.js`. Change it by hand for each release.

After changing app files, run `node tests/version.mjs --write` so phones notice the update, then `node --test tests/test.mjs`. The tests replay two real 2026 meetings.
