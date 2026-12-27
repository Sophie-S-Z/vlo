# Store listing of the Vlo buddy extension

Copy each text into the field with the same name in the Chrome Web Store dashboard. `docs/extension-setup.md`,
part 4, has the steps. The App Store can use the same words.

## Package tab

The store reads the name, the version and the short description from the package.

- Name: Vlo buddy
- Short description: A small pixel buddy that writes when you write. It counts your words on the pages that you
  choose, for your goal in Vlo.

## Store listing tab

### Description

```text
Vlo buddy is a small pixel buddy that writes when you write.

Pick a bunny, a kitten, a bear cub, a little ghost or a penguin, and give it a name. Your buddy sits at its desk on the page where you write. When you type, it types too. When you stop, it hums, stretches or takes a nap.

Your words count
Open a page that you write on, such as a Google Doc. Choose Vlo buddy in the toolbar, then Creative writing or Essay. The words that you write there count toward your daily goal and your streak in Vlo, a free writing app. They also help your buddy finish its own poems, stories and essays. A bar shows how near it is to the end. Finished works give coins for 24 rooms and outfits.

Put it where you want it
The small buddy shows your words and characters of today and the progress of its work. Drag it to any place on the page, and pull its corner to resize it. Click it to open the full buddy in its own window, with your words and characters. Close goes back to your page.

You stay in control
- Only the pages that you mark count. Every other page counts nothing.
- Your browser asks you before Vlo buddy can run on a site.
- Hide the buddy with one click. Its face stays on the page, and one more click brings it back.
- Pause the count at any time.

Private by design
- Vlo buddy counts keys and words. It never keeps which keys you press, and it never keeps your text.
- Password fields never count.
- The counts, the addresses of the pages that you mark, and the name, look, progress, place and size of your buddy stay in your browser.
- It gives the counts only to your open Vlo tab. It makes no network request.

How to start
1. Add Vlo buddy, and read the welcome page.
2. Meet your buddy at vlo-eight.vercel.app/buddy. Keep that window open while you write. You need no account.
3. Mark a page as Creative writing or Essay, and write.
```

### Other fields

- Category: Workflow & Planning
- Language: English
- Store icon: `extension/icons/icon-128.png`
- Homepage URL: https://vlo-eight.vercel.app/buddy
- Support URL: https://vlo-eight.vercel.app/send-feedback
- Mature content: off

## Privacy tab

### Single purpose

```text
Vlo buddy counts the words that a writer types on the pages that the writer marks as writing, and shows a small buddy that writes along. The counts go toward the writer's own goal in the Vlo writing app.
```

### Reasons for the permissions

`activeTab`

```text
When the writer opens the menu, it reads the address of the current tab. The menu needs the address to show if that page is marked, and to mark it as Creative writing or Essay.
```

`scripting`

```text
After the writer marks a page and allows its site, the extension puts its word counter (counter.js, a file in the package) into the pages of that site only. It uses chrome.scripting because the list of sites is the writer's own choice.
```

`storage`

```text
The extension keeps the word and character counts, the addresses of the marked pages, the buddy's name, look, progress, place and size, and the settings on this device. The counts wait there until a Vlo tab takes them.
```

Host permission

```text
The extension belongs to the web app at https://vlo-eight.vercel.app. Its content script there gives the counts to the writer's own Vlo tab and reads the name and look of the buddy. The host permission for this one site lets the extension bring an open buddy window back to the front, and put its script back after an update. Every other site is optional. The writer can write on any site, so the package lists http and https as optional, but the extension asks for one site at a time, only when the writer marks a page there. When the writer removes the last marked page of a site, the extension gives the access back.
```

### Remote code

No, I am not using remote code.

### Data usage

The store counts data that stays on the device too, so do not leave all boxes empty. Select these two:

- Web history: the extension keeps the addresses of the pages that the writer marks.
- User activity: the extension counts keys on those pages. It never keeps which keys.

Leave the other boxes empty. Then select the three statements below them. All three are true:

- The extension does not sell or give the data to third parties.
- It does not use the data for anything apart from its single purpose.
- It does not use the data for credit or lending.

### Privacy policy

https://vlo-eight.vercel.app/privacy

## Test instructions tab

```text
No account is necessary.
1. After the install, the welcome page opens. Choose "Agree and start". Nothing counts before that.
2. Choose "Open the buddy". On the Vlo page, pick a buddy and give it a name. Keep this window open.
3. Open a page with a text field, for example a new Google Doc.
4. Open the Vlo buddy menu in the toolbar. Choose "Essay". Chrome asks for access to that site. Choose "Allow".
5. Type a few words. The buddy in the corner types too. After about 2 seconds, the Vlo window shows the words in the row "Today".
6. Drag the buddy to a new place. Pull the small corner mark to resize it. Click it to open the full buddy, and choose "Close" there. Choose × on the small buddy to hide it, and click its face to bring it back.
7. Choose "Neither" in the menu. The count stops, and the extension gives the access to the site back.
```
