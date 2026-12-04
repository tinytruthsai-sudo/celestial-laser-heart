# CELESTIAL — A Night Written in the Stars

A cinematic, interactive digital wedding invitation for **Zayaan & Alina** (14 February 2027, Lahore).
All names, venues and stories are **fictional**. This is a portfolio demonstration.

**Live site:** https://tinytruthsai-sudo.github.io/celestial-laser-heart/

## What's inside

| Feature | How it works |
|---|---|
| Laser-heart opening | Canvas 2D. The heart curve is resampled by arc length so the laser head moves at an even speed, with a glowing trail, a faint projector beam, sparks (capped at 70) and a bloom when the heart closes. It starts on tap, click, Enter or Space. There is a "Skip intro" button, Escape also skips, and reduced-motion users see the finished heart with no tracing. |
| Ambient sky | One fixed canvas with parallax stars, small constellations and an occasional shooting star. It runs at about 30 fps and pauses in background tabs. |
| Countdown | Counts down to 14 Feb 2027, 6:00 PM Asia/Karachi (13:00 UTC). Pakistan has no daylight saving time. |
| Events | Five different compositions, each with an `.ics` download and a Google Calendar link. |
| Gallery | Original generated artwork (WebP, 720px thumbnails and full-size images), a lightbox with keyboard, button and swipe navigation. |
| RSVP | **Demo only.** It checks the form and shows a confirmation, but nothing is sent or stored. |
| Music | "Outside The Dream" by Ashot_Danielyan ([Pixabay](https://pixabay.com/music/ambient-outside-the-dream-futuristic-electronic-cinematic-373520/), Pixabay Content License). It never autoplays and only loads after the visitor taps. |
| Sharing | WhatsApp, native share sheet, copy link, and a QR code pointing to the live URL. |

No frameworks, no trackers, no external requests: fonts are self-hosted.

## Structure

```
index.html            single page
assets/css/styles.css all styles (fonts inlined at the top)
assets/js/main.js     all behaviour, split into small modules
assets/img/           gallery artwork, OG image, QR code
assets/audio/         background music (the supplied MP3, unchanged)
assets/fonts/         Cormorant Garamond, Jost, Syncopate (latin subsets, OFL)
.github/workflows/    GitHub Pages deployment
```

## Making the RSVP real

GitHub Pages only serves static files, so real RSVPs need a small backend. Options, from simplest:

1. **Google Forms or Google Sheets via Apps Script.** Free. The form posts to an Apps Script web app that appends a row to a Sheet.
2. **Formspree, Getform or Basin.** Free tiers exist, with a limit on submissions per month. You change the form's `action` and the page needs almost no code changes.
3. **Supabase or Firebase.** A free tier with a real database and an admin view. This needs row-level security rules so guests can only insert, not read.
4. **A WhatsApp Business Cloud API flow.** This sends RSVP confirmations by WhatsApp and needs a verified Meta business account.

Whichever you use, add spam protection (for example a honeypot field or Cloudflare Turnstile) and a privacy note telling guests what is stored.

## Adding real venue links

Each venue row has a `data-map-url=""` attribute. Put an `https://` map link there and the "Map link coming soon" label turns into an "Open map" link.

## Credits

- Music: "Outside The Dream (Futuristic, Electronic, Cinematic)" by Ashot_Danielyan, Pixabay Content License. The artist asks that the track not be uploaded to streaming platforms.
- Fonts: Cormorant Garamond, Jost, Syncopate (SIL Open Font License).
- Artwork, design and code: original.
