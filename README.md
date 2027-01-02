# Al-Hawary Warehouse 2027

Arabic RTL Android application for Al-Hawary scaffolding warehouse operations.

## Planned modules
- Inventory and item catalog
- Purchases and supplier records
- Site issue, returns, and site statements
- External supplier quantities tracked separately from owned stock
- Sales and site account payments
- PDF/print and WhatsApp sharing
- Company logo, export, and validated restore backup

## Android build
The project is built with Java 17 and Android Gradle Plugin. GitHub Actions produces a debug APK artifact for installation testing.

> The repository was initialized as a fresh project. A successful build and on-device testing are required before the APK can be considered ready for daily use.


## Parallel installation and data migration
- The 2027.2 Android build uses application ID `com.alhawary.warehouse2027`, separate from the earlier `com.alhawary.warehouse` package, so both apps can remain installed side by side.
- Export a validated JSON backup from the existing app and import it into the parallel app using the in-app restore flow.
- Keep the original app and its data until the imported records, balances, and reports have been checked on the new app.

- The parallel-install APK is built and published separately by the Android workflow after browser tests pass.
