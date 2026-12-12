# Fold for Android

[Download the signed Fold APK](downloads/Fold.apk?raw=true) · [SHA-256](downloads/SHA256SUMS)

An offline INR ledger for Android 8 and later. Use a current Android System WebView. The Java activity hosts the bundled interface and provides the inbox scan, document picker and CSV writer. No internet permission is requested.

<img src="docs/dark.png" width="300" alt="Dark dashboard with sample transactions"> <img src="docs/light.png" width="300" alt="White dashboard with sample transactions">

## Using Fold

- Add income or expenses with +. Tap an entry to edit or delete it.
- Select the month on the dashboard to view its balance (income less spending). Set a monthly budget and explore spending by category in Insights.
- Open the import arrow to choose CSV, Excel or bank SMS. Select Settings to switch themes or export every month as CSV.
- Records live in app-private WebView local storage. Clearing data or uninstalling removes them. Export before switching phones or signing keys. CSV contains financial data in plain text and excludes budgets and settings.

## Import

Choose a UTF-8 CSV or unprotected .xlsx file with headers on the first sheet. The limit is 8 MB and 10,000 rows per file. Map Date, Description, Amount, Type, Category and Note as needed. Separate Debit and Credit columns are supported. Dates default to day first. Positive amounts default to expenses unless you select signed amounts or map the type. All values are treated as INR.

Review the totals and skipped count. Possible duplicates with the same date, signed amount and description are unchecked. This can miss duplicates with different descriptions. Edit any saved row to correct its category.

Scan SMS checks up to 1,000 matching messages from the last 90 days after requesting READ_SMS. Scans run on demand only. Android may restrict this permission on sideloaded apps. Paste one alert at a time if scanning is unavailable. The parser uses English transaction keywords and the message receipt date for inbox imports. Bank formats vary. Check the proposed amount and direction before saving. Full SMS bodies are not stored as ledger records.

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

