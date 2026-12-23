MOO MOO BUCKS / MOMO MTN — RESTORED POS PACKAGE

CONTENTS
- index.html, style.css, app.js: existing cashier + kitchen POS interface
- firestore.rules: Firestore security rules for the three collections used by this POS

MENU / WORKFLOW
- Keeps the existing menu categories and menu items in app.js.
- Keeps Half Plate and Full Plate buttons on each menu item.
- Adds Previous Sales with date filtering, totals, cancelled-order count, and bill reprint.
- Opens a formatted 80 mm customer bill print page automatically after a successful order.
- Keeps cashier, kitchen display, order summary, daily summary, individual stock toggles,
  and bulk out-of-stock controls.
- Makhani prices in this build: Veg Full ₹120; Paneer Half ₹100 / Full ₹150;
  Cheese Corn Full ₹170. Other configured prices remain as in the supplied project.

DEPLOY WEBSITE
1. Extract this ZIP.
2. Open the momo-mtn folder.
3. Upload the CONTENTS of momo-mtn (index.html, app.js, style.css) to the root of the
   GitHub Pages repository that serves your /momos-pos/ site. Keep the same paths.
4. Do not upload the parent folder as an extra nested directory unless your Pages setup
   expects that structure.

PUBLISH FIRESTORE RULES
1. Firebase Console → project momo-mtn-9a01c → Firestore Database → Rules.
2. Replace the rules editor contents with firestore.rules and click Publish.
3. Firebase Console → Authentication → Sign-in method → enable Anonymous.
4. Reload the POS. The connection indicator should change to Live · Synced after sign-in
   and Firestore listeners connect.

COLLECTIONS / PERMISSIONS
- orders: signed-in reads; validated create; status-only transition updates; deletes denied.
- products: signed-in reads; only available + updatedAt may be written; deletes denied.
- dailyOrderCounters: signed-in reads; validated create and +1 updates; deletes denied.
- All other collections/paths are denied.

IMPORTANT SECURITY NOTE
This app currently signs in anonymously. Firestore's signedIn() check therefore means any
visitor who can load this public site and complete anonymous sign-in can potentially use the
same allowed POS operations. These rules prevent unauthenticated access and restrict document
shapes, but they do NOT distinguish an owner/cashier from a kitchen user or a random visitor.
For a public-facing deployment, add real staff authentication and role-based rules before
relying on these rules for sensitive business operations.

The Firebase web config in app.js identifies the Firebase project; it is not a server secret.
Never put service-account private keys in this website ZIP.


BILL / BLUETOOTH THERMAL PRINTER NOTE
- After an order is saved, the POS opens the customer bill print page and invokes the browser print
  dialog. Select the paired Bluetooth thermal printer in Android/Chrome's print service.
- A normal website cannot silently choose a Bluetooth printer or guarantee a no-dialog
  ESC/POS print. The printer's driver/service must expose it to Android printing.
- Paper cutting is controlled by the printer/driver. Enable Auto Cut in the printer's
  Android print service or printer utility if the model supports it. This website does not
  send a raw ESC/POS cutter command, so auto-cut cannot be guaranteed from browser printing.
- The bill page is formatted for 80 mm paper. If your printer is 58 mm, change the
  @page size in printcustomer bill() in app.js from 80mm to 58mm.
