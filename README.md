# MemoryCapsule

A local, pixel-inspired time capsule for photos and letters. Built with Expo SDK 58, React Native, JavaScript and SQLite.

## Setup

Install Node.js 22.13 or newer and open this folder in VS Code. Run in PowerShell

~~~powershell
npm install
npx expo install --fix
npm run test:sqlite
npx expo start
~~~

Open the QR code in a compatible Expo Go app, or press A for an Android emulator.

## Using capsules

1. Use Timeline to create a capsule, Photos to upload photos, or Letters to write a letter.
2. In Photos, tap the fixed plus button and choose Add Photo to copy images into app storage, or Add Album to create a pink folder. Open a folder before adding photos to place them in that album. In Letters, enter your note and save it.
3. Save to your timeline. Open any capsule to view, edit or remove it.
4. Your capsules remain on this device and work offline. There are no accounts or automatic sync. Open a capsule and tap Share Photo Strip to preview and send it as a PNG image through a messaging app. The strip includes the photo, letter, title, date and tags. Long letters are split into numbered strips, which you can share in order. Images do not automatically import into the recipient’s timeline.

Photos retain their aspect ratio. Letters have no app-imposed minimum or maximum length. Clearing app data or uninstalling may erase your capsules.

## Collections

Use the Timeline, Photos and Letters tabs to filter your saved capsules. Dates and tags are shown on each capsule.

## Files

- App.js contains the interface.
- src/db.js handles SQLite storage.
- src/photos.js copies photos into app storage.
- src/CapsuleStrip.js displays and exports photo strips.
- index.js registers the app.
- tests/sqlite.mjs checks the database SQL using Node SQLite.
- eas.json includes an optional Android APK build profile.

## Optional Android APK

With a free Expo account, run

~~~powershell
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
~~~

Download the APK from the build link when it finishes. Free builds have quotas.

Photos are copied into the app’s local document storage. Keep the original photos or another backup if you need them after uninstalling or clearing app data.

The Photos tab contains only independent photo uploads. Photos attached to capsules remain with their capsules. Older records without a collection type remain in Timeline after the database update.

## Anniversary and monthsary

Set your relationship start date on Timeline. The counter shows elapsed years, months and days, total days together, and the next monthly and yearly milestones. For shorter months, a date such as the 31st uses the last day of that month.

## Local backup

Open Local Backup & Restore on Timeline. Export a JSON backup and save it using the phone share menu. The file includes photos, albums, capsules, letters and the anniversary date. It contains readable personal content, so keep it in a private location.

To restore, choose the backup file. Existing records with matching IDs are kept; new records are added. The current anniversary date is kept if one is already set. Large libraries may require more memory and storage.

## Capsule decoration

When creating or editing a capsule, choose a pastel cover and optional pixel washi tape. The preview updates immediately. Decorations appear on capsule cards and details and are included in local backups.

## Photo Strip Studio

Open a standalone photo and tap Design Photo Strip. Choose up to three library photos, a pastel color, a pixel or dot pattern, and an optional caption. Share the preview as a PNG. The original photos remain unchanged.
