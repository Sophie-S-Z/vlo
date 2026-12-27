# Set up the Vlo buddy extension

The extension (`extension/`, ADR 0022 and 0024) counts the words on the pages that a writer marks as creative
writing or an essay, and gives the counts to the open Vlo buddy page. One build works in Chrome, Edge, Brave, Arc and
Safari on the Mac. It makes no network request.

The product owner does the store steps. Ask Claude or Codex for a new build when the code changes. Never
commit a store password, a signing certificate or an Apple account file.

## 1. Make the build

Use a terminal in the repository folder.

```sh
npm ci
npm run extension
```

The build goes into `dist-extension/`, and the store file is `dist-extension.zip`. Git ignores both. The store build runs only with Vlo's own site.
To try it with a Vlo on this computer (`npm run preview`), build with `npm run extension -- --dev`.

## 2. Try it in Chrome, Edge, Brave or Arc

1. Open `chrome://extensions` (in Edge, `edge://extensions`).
2. Turn on Developer mode.
3. Choose Load unpacked, and select the `dist-extension` folder.
4. The welcome page opens. Read it, and choose Agree and start.
5. Choose Open the buddy, and meet your buddy. Keep this window or tab open. Then pin "Vlo buddy" to the toolbar.
6. Open a page that you write on, such as a Google Doc. Choose the Vlo buddy button, then Essay or Creative
   writing. Chrome asks for access to the site. Choose Allow.
7. Type a few words. After about 2 seconds, the buddy page shows them under "On writing pages".

After a new build, choose the reload arrow on the extension's card.

## 3. Try it in Safari on the MacBook Air

Use the newest Xcode from the Mac App Store. The steps are for the MacBook Air with the M5 chip on the newest
macOS.

### A quick test, with no Xcode project

1. In Safari, choose Safari > Settings > Advanced. Turn on "Show features for web developers".
2. Choose Safari > Settings > Developer. Turn on "Allow unsigned extensions". Safari asks for your Mac
   password. Safari turns this off again when you quit it.
3. In the same tab, choose "Add Temporary Extension…" and select the `dist-extension` folder.
4. Choose Safari > Settings > Extensions, and turn on Vlo buddy.
5. Do steps 4 to 7 of part 2 in Safari.

Safari removes a temporary extension after 24 hours or when you quit Safari.

### The Xcode project, for the App Store

1. Open Xcode once, and let it install its parts.
2. In the terminal, in the repository folder, run:

```sh
xcrun safari-web-extension-packager dist-extension --project-location ../vlo-safari \
  --app-name "Vlo Buddy" --bundle-identifier org.vlo.buddy --macos-only --swift --copy-resources
```

The bundle identifier must be unique in your Apple account. Put your own reverse domain in place of
`org.vlo.buddy` if you have one.

3. Xcode opens the new project. Read the warnings about manifest keys. Safari can ignore
   `matchOriginAsFallback`, so check the count in a Google Doc by hand.
4. Choose the "Vlo Buddy (macOS)" scheme, then Product > Run. The small app opens, and Safari lists the
   extension under Settings > Extensions.
5. After a new build of the extension, run step 2 again with `--force`, then Product > Run.

The tool had the name `safari-web-extension-converter` before. Apple's guides are
[Packaging a web extension for Safari](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari)
and
[Running your Safari web extension](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension).

## 4. Publish (the owner only, and only after a yes)

Each store step costs money or makes the extension public, so do it only when you decide to.

- Mac App Store: Safari extensions need the Apple Developer Program (a yearly fee). In Xcode, set your team
  under Signing & Capabilities, choose Product > Archive, then Distribute App. App Store Connect also has a
  web packager that takes the zip.
- Edge, Brave and Arc can use the Chrome Web Store build.

### Chrome Web Store, step by step

Before you start: merge the pull request of this version, and open https://vlo-eight.vercel.app/privacy. It must
show version 29 or later, because the store's reviewer reads it.

1. Choose the Google account that will own the extension. You cannot change its email address later.
2. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/two-step-verification) for that
   account. The store does not publish without it.
3. Open the [developer dashboard](https://chrome.google.com/webstore/devconsole). Accept the agreement, and pay
   the one-time fee.
4. On the Account page, type a publisher name and a contact email. Verify the email.
5. On the same page, declare if you are a trader or a non-trader. A person who publishes a free tool as a hobby is
   usually a non-trader. A trader's legal name and contact details are public. The
   [trader page](https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure) explains both.
6. Choose Add new item, and upload `dist-extension.zip`.
7. On the Store listing tab, copy the texts of `extension/store-listing.md`. Upload the icon, the five
   screenshots and the two promo tiles.
8. On the Privacy tab, copy the single purpose, the reasons and the data answers of the same file.
9. On the Distribution tab, choose Free, Public and All regions.
10. On the Test instructions tab, copy the test instructions.
11. Choose Submit for review. To choose the day of the launch yourself, clear the box that publishes after the
    review. Then publish within 30 days of the approval.

A review takes a few days for most extensions, and up to a few weeks for some. Write to the store's support after
three weeks. The store sends its answer to the contact email.

For an update, raise `version` in `extension/manifest.json`, make the build, and upload the new zip on the Package
tab. A change to the data that the extension keeps also needs a change to the welcome page, the privacy page and
the Privacy tab.

## 5. Check by hand after each change

- Google Docs in Chrome: mark a document, type, and see the count on the buddy page.
- Drag the buddy, pull its corner, reload the page, and see it in the same place. Click it, then choose Close.
- Choose × on the small buddy, then click its face. The buddy comes back.
- A page with no mark counts nothing, and a password field never counts.
- Remove the last page of a site. Then `chrome://extensions`, Details, no longer lists the site.
- Pause counting stops the count.
- The Safari build counts in the same way.
