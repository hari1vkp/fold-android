# Fold for Android

[Download the signed Fold APK](downloads/Fold.apk?raw=true) · [SHA-256](downloads/SHA256SUMS)

An offline INR ledger for Android 8 and later. Use a current Android System WebView. The Java activity hosts the bundled interface and handles explicitly shared text, document picker and CSV writer. Version 1.5 requests no Android permissions.

<img src="docs/dark.png" width="300" alt="Dark dashboard with sample transactions"> <img src="docs/light.png" width="300" alt="White dashboard with sample transactions">

## Fold 1.5

**Back up** from Settings → Google Drive backup → Back up to Google Drive. Create a password and choose Drive in the Android file picker. Choose a folder and save. Check the file has synced in Drive before switching phones. This is a manual snapshot. Google Drive must be installed, signed in and available in the picker. A local folder also works.

**Restore** from Import → Import from Google Drive → Choose a file. Pick the encrypted Fold JSON file, enter the password and compare record counts. Replacing local data restores all transactions, IOUs, repayments, budgets, custom categories, favourites and theme. Make a separate backup of your current data first. CSV and Excel imports instead use the regular duplicate review.

Backup files use AES-256-GCM with a fresh IV and a key derived with PBKDF2-HMAC-SHA256, 600,000 iterations and a random salt. Fold does not store or recover passwords. Keep a strong unique password in your password manager. Encryption applies to the backup file. CSV exports remain plain text.

**Bulk expenses** are available from + → Bulk expenses or Import → Bulk expenses. Enter up to 100 rows or paste lines such as `Coffee 80`, `Metro 45.50` and `Gym ₹1,200`. Edit categories and dates, then review the selection and total. Suspected duplicates start unchecked.

<img src="docs/bulk.png" width="300" alt="Bulk expense entry"> <img src="docs/restore.png" width="300" alt="Preview before restoring">

## Fold 1.4

Tap a slice in Insights to highlight the category, amount and share of monthly spending. Use View expenses to open the matching transactions. The arrows cycle through small slices. Tap the active slice again or choose Show total to reset. The Home spending bar also opens categories directly.

<img src="docs/insights.png" width="300" alt="Selected rent slice with category details">

## Fold 1.3

The picker includes 130 expense and 17 income categories. Swipe the group filters or search for a category, merchant or related term. Try petrol, chai, gym, metro, Swiggy or electricity. Star categories for quick access. Creating a custom category is still available by typing its name.

New entries suggest a category as you type until you make a manual choice. Matching uses local keywords and consistent past names. CSV, Excel and shared SMS imports also use matching. Review before saving.

To organise old expenses, use **Insights → Review Other** for the selected month or **Settings → Review Other** for all months. Uncheck any incorrect suggestions and confirm the remaining moves. Entries without a match stay in Other. Edit these individually. This changes only the category.

## Version history

[GitHub tags](https://github.com/hari1vkp/fold-android/tags) preserve source, APK and checksum at each version. Use the newest build for installation. Version 1.0 requested inbox access and was superseded by the permission-free builds.

- [1.5](https://github.com/hari1vkp/fold-android/tree/v1.5.0) adds encrypted Drive backups, restore and bulk expenses.
- [1.4.1](https://github.com/hari1vkp/fold-android/tree/v1.4.1) keeps chart focus highlights on the slice and clear of the centre text.
- [1.4](https://github.com/hari1vkp/fold-android/tree/v1.4.0) adds interactive spending charts.
- [1.3](https://github.com/hari1vkp/fold-android/tree/v1.3.0) adds grouped categories, suggestions and bulk review.
- [1.2](https://github.com/hari1vkp/fold-android/tree/v1.2.0) adds IOUs and custom categories.
- [1.1](https://github.com/hari1vkp/fold-android/tree/v1.1.0) replaces inbox scanning with sharing.
- [1.0](https://github.com/hari1vkp/fold-android/tree/v1.0.0) is the original build.

## What changed in 1.2

- Home shows the selected month's balance, budget and spending mix. Tap a leading category to inspect its entries. Insights includes the full breakdown and daily allowance.
- IOUs are tracked separately across all months. Choose I owe or They owe me, enter a person and optionally add a due date. Open a record to log a partial or full repayment, undo a payment or edit details. The Settled tab keeps completed records. Due dates appear in the app only.
- 40 expense categories and 9 income categories are included. In All categories, star favourites or type a new name to create one. Settings → Categories also manages favourites. Existing transaction IDs and category assignments are preserved.
- Export IOUs separately from transactions. The IOU CSV is for reference and includes repayment history. Do not import it as a transaction sheet.

<img src="docs/ious.png" width="300" alt="IOU balances in the sample ledger">

## Using Fold

- Add income or expenses with +. Tap an entry to edit or delete it.
- Select the month on the dashboard to view its balance (income less spending). Set a monthly budget and explore spending by category in Insights.
- Open the import arrow to choose CSV, Excel or bank SMS. Select Settings to switch themes or export every month as CSV.
- Records live in app-private WebView local storage. Clearing data or uninstalling removes them. Export before switching phones or signing keys. CSV contains financial data in plain text and excludes budgets and settings.

## Import

Choose a UTF-8 CSV or unprotected .xlsx file with headers on the first sheet. The limit is 8 MB and 10,000 rows per file. Map Date, Description, Amount, Type, Category and Note as needed. Separate Debit and Credit columns are supported. Dates default to day first. Positive amounts default to expenses unless you select signed amounts or map the type. All values are treated as INR.

Review the totals and skipped count. Possible duplicates with the same date, signed amount and description are unchecked. This can miss duplicates with different descriptions. Edit any saved row to correct its category.

Select an individual bank message and choose Share → Fold, or paste one alert into the import screen. Fold cannot read the inbox. Check the date (defaults to today), amount and direction before saving. The parser uses English transaction keywords. Full messages are not saved in the ledger.

## Build

Use Linux with Java 21, Eclipse ECJ 3.38.0, zip, Android SDK Platform 35 and Build Tools 35.0.0. Set the paths for your SDK and compiler.

```sh
export BT="$ANDROID_HOME/build-tools/35.0.0"
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
export ECJ="$HOME/ecj-3.38.0.jar"
export KEYSTORE="$HOME/fold.keystore"
read -rs -p 'Keystore password ' STOREPASS
export STOREPASS
./build.sh
```

The first build creates a signing key if absent. Keep the keystore and password private for future updates. The script verifies the signed Fold.apk. A separately signed build cannot update another install in place.

## Interface tests

Serve the assets directory using `python -m http.server 3000 --bind 127.0.0.1 -d assets`. With Python Playwright, openpyxl and Chromium installed, run `python tests/smoke.py`. This exercises browser-side logic. Verify native permissions, the system picker, system bars and back navigation on Android separately.

## Assets

Manrope, Lucide, Papa Parse and read-excel-file are bundled with license files in assets. The mountain illustration was generated locally for Fold.

