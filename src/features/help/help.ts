/*
 * The Help page (spec section 14, Phase 6 task 4; plan decisions T4 and T5). It is the user guide, so it
 * works offline. The support lines come from each organization's own site on `checkedOn`. A change raises
 * the version and sets the date.
 */

export interface GuideSection {
  title: string;
  steps: string[];
  /** Shown only in a build with a Supabase project (plan decision T3: launch with sharing off). */
  needsSharing?: true;
}

export interface SupportLine {
  name: string;
  detail: string;
  url: string;
}

export const HELP = {
  version: 43,
  date: '2026-12-27',
  guide: [
    {
      title: 'Start a project',
      steps: [
        'In the Library, choose New project.',
        'Pick one or more shapes: Novel, Memoir, Poetry collection, Script, Comedy, Essay, Article, Research paper or Open writing.',
        'An essay, an article, a research paper or a comedy project can start from a structure, such as IMRaD, a five-paragraph essay, a how-to article, a stand-up set or a sketch.',
        'Choose Create project. The first item opens, ready for your words. Next time, Continue writing in the Library opens the item that you wrote in last.',
        'For a fast note, choose Quick note (the notebook icon) in the Library. The note goes into the Inbox folder at the top of the project.',
        'To bring in a backup or writing from Word, PDF, OpenDocument, RTF, EPUB, a web page, Markdown, plain text or Scrivener, choose Import in the Library. A PDF gives its words but not its bold or italic.',
      ],
    },
    {
      title: 'Find the tools',
      steps: [
        'Vlo shows few tools at a time, so the page stays calm. Every tool is still there.',
        'Point at an icon, or move to it with Tab, to see its name.',
        'Press Ctrl+K (Cmd+K on a Mac), or choose Search, and type what you want: a tool such as Insights, History or Sound, a view such as the Codex, or an item.',
        'Type / in the text for headings, lists, footnotes, images, citations and more. Select words for a small menu of styles, links and comments.',
        'The More tab next to the views holds the Outline, the Codex, Feedback, Book, Submissions and Progress.',
        'A short guide above the text shows the basics, one step at a time. Close it when you know them. Settings, Writing, can show the guide again.',
      ],
    },
    {
      title: 'Use the menus above the text',
      steps: [
        'Insert holds footnotes, images, math, scene breaks, page breaks and special characters.',
        'Format holds the text styles, the fonts, the colors and the paragraph styles.',
        'Review holds Find, Read aloud, Speak to write, the checks and Print. Print shows only the open text.',
        'Mode, at the end of the toolbar, changes between Editing, Suggesting and Viewing. In Viewing, the text cannot change.',
        'On a phone, these menus are in More tools. While the keyboard is open, the toolbar sits on top of it.',
      ],
    },
    {
      title: 'Make the page your own',
      steps: [
        'An item opens with the cursor where you left it.',
        'After 8 hours or more away, a line over the text shows the last sentence before the cursor. It goes away at your first key. To turn it off, go to Settings, Writing, and turn off Show where I stopped.',
        'In prose, choose Page look (next to the word count). Set the text width, the paragraphs, the line spacing and a screen font. The Wide look fills the screen.',
        'A look changes this screen only. Choose Save this look to keep it with a name.',
        'Choose Word target, or Set a word target in the command menu (Ctrl+K), to set the words for one item. A ring fills as you write, and a bar in the binder shows how far the item is.',
      ],
    },
    {
      title: 'Write and find your text',
      steps: [
        'Vlo saves each change on this device within a second. The save status shows “Saved”.',
        'Add, rename and drag items in the binder on the left. The keyboard and the item menu move them too.',
        'Press Ctrl+K (Cmd+K on a Mac) to find an item by its title or its text, or to run an action.',
        'Choose Focus to hide everything but the text. Escape leaves Focus mode.',
        'To make a note to yourself, select the words and choose Comment. Exports and shares leave comments out.',
        'In an English project, Review has Style check. It marks repeated words, filler words, cliches and long sentences. Put the cursor in the marked words to see why. The check never changes your text.',
      ],
    },
    {
      title: 'Use headings, checklists and page breaks',
      steps: [
        'In prose, the style menu at the start of the toolbar has Body text, Heading 2, Heading 3 and Heading 4. The item title is the top heading.',
        'Choose Checklist, or type [ ] and a space at the start of a line, for a list with boxes. Click a box to tick it.',
        'Press Ctrl+Enter (Cmd+Enter on a Mac) for a page break. The page view, Word, PDF and EPUB start a new page there.',
        'Choose Outline (next to the word count) to see the headings and scenes of the item, with the words in each. Click one to go there.',
        'In a wide window, the outline stays in the margin. Choose Outline again to put it away.',
        'Press Ctrl+K (Cmd+K on a Mac) and type a heading to go to it.',
      ],
    },
    {
      title: 'Paste, copy formats and change case',
      steps: [
        'A paste from Google Docs, Word or a web page keeps bold, italic, links, headings, lists and footnotes. It takes the font and the colors of your project.',
        'To keep the fonts, sizes and colors of the paste, choose Keep the original look under the toolbar.',
        'Press Ctrl+Shift+V (Cmd+Shift+V on a Mac) to paste plain text.',
        'Paint format, in Format, copies the styles at the cursor. Select other words, and they take the styles. Choose it twice to keep it on, and press Escape to stop.',
        'Format, Case, has UPPERCASE, lowercase, Title Case and Sentence case. Shift+F3 steps through them.',
      ],
    },
    {
      title: 'Move paragraphs',
      steps: [
        'Press Alt+Shift+Up or Alt+Shift+Down to move the paragraph with the cursor, or the selected paragraphs.',
        'In a list, the item moves in its list. In a poem, the line moves in its stanza. Add Ctrl (Cmd on a Mac) to move the stanza.',
        'With a mouse, point at a paragraph. Drag the handle at its left to move it.',
        'Click the handle for its menu: Turn into, Duplicate, Move up, Move down, Copy link to this paragraph and Delete.',
        'Copy link to this paragraph gives a link that opens the item at the start of that paragraph. The link holds no words of the text.',
      ],
    },
    {
      title: 'Find and replace in the whole project',
      steps: [
        'Press Ctrl+F (Cmd+F on a Mac) to find, or Ctrl+H for Replace.',
        'Choose Whole project to see each item with matches. Click an item to open it at the first match.',
        'Replace all in project shows the count and asks first. History keeps a snapshot of each item from before.',
        'Choose Use a pattern to search with a regular expression. In Replace, $1 puts in the first group.',
        'A pattern with an error shows the error, and Vlo does not search.',
      ],
    },
    {
      title: 'Change the space between letters, words and lines',
      steps: [
        'In any project, choose Spacing in More tools, or type /spacing.',
        'Drag a slider, or type any number in its box. The text on your screen changes at once.',
        'The same controls are in Settings, under Reading comfort. Exports keep their own spacing.',
      ],
    },
    {
      title: 'Put an image in the text',
      steps: [
        'Drop an image file on a scene, a memory or a page. The image goes in where you drop it. In a poem, an image goes between two stanzas. You can also paste an image, or type / and choose Image.',
        'Vlo asks for the alt text: what the image shows, for a reader who cannot see it. Choose Decorative when the image adds nothing that the words do not say.',
        'Drag the image to move it. Or select it and press Alt with the Up or Down arrow key. Press Enter on a selected image to change its alt text, caption, size or place.',
        'Vlo keeps a copy of at most 1,600 pixels on the long side, on this device. The copy holds no camera data, such as the place of a photo. Backups keep each image.',
        'Word, PDF and EPUB exports hold each image with its caption, and Word and EPUB hold its alt text. Rich Text and web pages hold each image too. Markdown with images comes as a zip file. Manuscript format, plain text, web copies and scripts put a line such as “[Image: The harbour]” in its place.',
        'A share link holds each image at most 1,600 pixels on its long side, sealed like the text, up to 20 MB for the link. Sync sends each image of up to 2 MB to your other devices. A larger image stays on its device, and the other devices show its alt text.',
      ],
    },
    {
      title: 'Link to another item',
      steps: [
        'Type [[ in a text, or choose Insert, Link to an item. Vlo lists the items of the project and their headings. Type to filter the list, then press Enter.',
        'The link shows the title of the item, and it follows a new title. Click a link to open its item. Ctrl-click opens it beside the text, in split view.',
        'Select a link and press Enter to open it. The line under the toolbar also offers Open beside and Remove link. A link to a deleted item shows a quiet broken style.',
        'The details panel lists under Links here each item that links to the open item. PDF, Word and EPUB exports keep each link to an item in the export.',
      ],
    },
    {
      title: 'Put a table in the text',
      steps: [
        'Choose Insert, Table, or type / and choose Table. Move over the grid, or use the arrow keys, to set the rows and the columns, then click or press Enter.',
        'Tab moves to the next cell, and Shift+Tab to the cell before it. Tab in the last cell adds a row. Drag the edge of a column to change its width.',
        'With the cursor in a table, Format, Table adds and deletes rows and columns, turns the header row on and off, merges the selected cells, splits a cell and deletes the table.',
        'Word, PDF, EPUB, Rich Text and Markdown exports keep each table. Plain text, Fountain and Final Draft files put each row on one line, with “|” between its cells. A web copy keeps tables for AO3. Medium and Substack get the words of each cell as lines of text.',
      ],
    },
    {
      title: 'Set the margins, page numbers and page lines',
      steps: [
        'Open Page, the page icon above the text. Under Page setup, choose Normal, Narrow, Wide or Custom margins. Custom margins take a value for each side, in inches or millimeters.',
        'Choose where the page numbers go: at the bottom center, at the top right, or nowhere.',
        'A header line and a footer line can show the project title, the item title or your own text. The item title is the title of the item or chapter on the page.',
        'The page view, PDF, Word and Rich Text exports use the same values. A book layout, standard manuscript format and a script keep the pages of their own format.',
      ],
    },
    {
      title: 'Check spelling and grammar',
      steps: [
        'In English prose, choose Review, then Spelling and grammar. The first time, Vlo downloads the check (about 8 MB) from its own files. Then it works offline.',
        'After a pause in typing, a rose wavy line marks a spelling mistake and a sky dotted line marks a grammar slip. Put the cursor in a mark to see why, and choose a fix.',
        'Add to dictionary keeps a word that is right. Ignore hides one mark in this item. Turn off this rule hides every mark of its kind. Settings, Spelling and grammar lists your words and the rules that you turned off.',
        'Codex names and the names on the People screen are never spelling mistakes. The check runs on this device, so your text stays here.',
      ],
    },
    {
      title: 'Find another word or a rhyme',
      steps: [
        'Put the cursor in a word and press Shift+F7, or choose Review, then Thesaurus. The card lists the meanings of the word, the words for each meaning, and the opposites.',
        'Choose a word to put it in place of yours. It keeps the capital and the formats of your word, such as bold. Type another word in the card and press Enter to look it up.',
        'In a poem, the card has a Rhymes tab, with rhymes and near rhymes. Turn on the syllable switch, such as Only words of 1 syllable, to keep the line length. A poetry collection also has Rhymes in the Workshop.',
        'The thesaurus comes from Open English WordNet and the rhymes from the CMU pronouncing dictionary. Both run on this device.',
      ],
    },
    {
      title: 'Type less with shortcuts and Codex names',
      steps: [
        'In English prose, Vlo fixes common typos as you type, such as “teh” to “the”. Press Backspace at once to keep what you typed. Settings, Writing turns the typo list off.',
        'In Settings, Writing, add your own text shortcuts: type “mh” and a space to get “Marigold Harbour”. Each shortcut has its own switch.',
        'After three letters of a Codex name, the rest of the name shows faintly. Press Tab to take it, or type on. Type @ for a list of the Codex entries and the items, and press Enter to put a name in the text.',
      ],
    },
    {
      title: 'Make the toolbar and the keys yours',
      steps: [
        'Open Insert, Format, Review or More tools, and choose Customize toolbar at the end. Turn on the switch of a tool to pin it on the toolbar. Drag a pinned tool, or use its arrows, to change the order.',
        'A pinned tool stays in its menu too. A phone shows the first four pinned tools, and the More menu lists the others. Reset the toolbar puts Vlo’s own tools back.',
        'In Settings, Keyboard, choose Change next to a tool, then press the new key. A key needs Ctrl or Alt (Command, Control or Option on a Mac), or it is an F key.',
        'When another tool or the browser uses the key, Vlo asks before it gives the key to your tool. Reset puts Vlo’s key back. The shortcut sheet (Ctrl+/) shows your keys.',
        'When you sign in, your toolbar and your keys go with your account to each device.',
      ],
    },
    {
      title: 'Give paragraphs a style',
      steps: [
        'A prose project starts with five paragraph styles: Epigraph, Letter, Text message, Song lyrics and Sign.',
        'Put the cursor in a paragraph, open the Text style menu, and choose a style. Format, Paragraph styles, the block handle, the / menu and the command menu (Ctrl+K) list the styles too.',
        'To change a style, choose Format, then Change this style. Set the name, the font, the size, the alignment, the indent, the space before and after, and italic. Each paragraph with the style changes with it.',
        'Format a paragraph directly, then choose Update the style to match: the style takes the alignment, italic, font and size of that paragraph. New style from this paragraph makes a style from its look.',
        'Word exports get real Word styles with the same names. PDF, EPUB and the book layout use the style values. Markdown keeps only the text.',
      ],
    },
    {
      title: 'See the parts of speech',
      steps: [
        'In an English item, choose Review, then Show parts of speech. Nouns, verbs, adjectives, adverbs and conjunctions each get a color and a line of their own.',
        'The bar above the text names each color. Choose a name to turn that kind of word off or on. The tagger runs on this device and makes some mistakes, so use it as a guide.',
      ],
    },
    {
      title: 'Hear your text read aloud',
      steps: [
        'Choose Read aloud in Review. Vlo reads from the cursor to the end, or only the selected words. There is no limit on the length.',
        'Pick a voice. The ten natural voices, five female and five male, sound the same on every device. They download once (263 MB) the first time that you read with one. They speak English, Spanish, French, Portuguese and Korean.',
        'The voices of your device are in the list too. Every voice runs on this device, so your text stays here. To free the space, choose Delete the natural voices in Settings.',
        'When the Codex has characters, turn on Table read. Each character speaks in a voice of their own, and you can pick each voice.',
      ],
    },
    {
      title: 'Write a poem in a form',
      steps: [
        'In a poem, choose Review, then Craft labels.',
        'Pick a form above the poem: sonnet, villanelle, ghazal, haiku, pantoum or sestina.',
        'Vlo lists each line that breaks the form: the line count, the rhyme, a refrain, an end word or the syllables. Choose a note to go to its line.',
        'Rhyme and syllables are checked in English. The lines, stanzas, refrains and end words are checked in every language.',
      ],
    },
    {
      title: 'Use the Workshop',
      steps: [
        'A poetry collection, an essay, an article, a research paper and a comedy project have a Workshop. Choose More next to the view tabs, then Workshop.',
        'Erasure: pick a poem or paste a text, then choose the words to keep. The kept words stay where they stood, and Make the poem saves the result as a new poem.',
        'Golden shovel: type a line that you borrow and its poet. Each word of the line ends one line of your poem, in order.',
        'Echoes lists the words that come back from poem to poem. Line endings shows where each line of a poem ends: on a pause, running on, or on a small word. Rhymes lists the rhymes and near rhymes of a word.',
        'Spine lists the first sentence of each paragraph of an essay, an article or a paper. Read in order, those sentences should make the argument.',
        'An article has Headlines, to compare headline ideas by their length. A research paper has Citation check, which counts the citations of each source and lists the sources that the text does not cite.',
      ],
    },
    {
      title: 'Write comedy',
      steps: [
        'A comedy project holds bits, and a set holds bits in order. Start from a stand-up set, a sketch, a parody, a roast, a top ten list or a satirical news story.',
        'Each bit of a structure shows a short guide above the text, as in an essay.',
        'In the Workshop, Punch words shows the last word of each joke, and Premise machine gives a random idea for a bit.',
        'Put a blank line after each joke, so Punch words can find it.',
        'After a punchline, type /rimshot, or choose Rimshot in More tools. Vlo plays a drum and a cymbal.',
      ],
    },
    {
      title: 'Go back to an earlier draft',
      steps: [
        'Vlo saves a snapshot after every 10 minutes of writing.',
        'Vlo keeps all automatic snapshots of the last day. After that, it keeps the newest one of each day for 30 days, then the newest one of each week. The snapshots that you save, name or pin always stay.',
        'Choose History, then Save a snapshot now before a bold edit.',
        'Pick a snapshot in History to see its changes from the current text.',
        'Choose Restore this snapshot. Vlo saves the current text as a snapshot first.',
      ],
    },
    {
      title: 'Name, date and pin your snapshots',
      steps: [
        'Pick a snapshot in History. Under Details, give it a name, a note or a different date and time, or pin it. Its text does not change.',
        'History sorts by the date that you give. Vlo also shows the time when it saved the snapshot.',
        'Keep this snapshot as a version makes a named version from it. Delete this snapshot removes it, and Undo puts it back.',
      ],
    },
    {
      title: 'Keep versions of a scene or poem',
      steps: [
        'To try a new direction, choose History, then Versions, and save the text as a named version.',
        'Switch to this puts a version in the editor and keeps the text it replaces as a version.',
        'Compare shows each paragraph that differs. Use this takes one paragraph of the other version into your text.',
        'Edit details changes the name, the note and the date of a version.',
        'Versions go in backups and sync. Exports and word counts use the version in the editor.',
      ],
    },
    {
      title: 'Reply to and resolve comments',
      steps: [
        'On a wide screen, each comment is a card beside its words. On a narrow screen or a phone, tap the small count beside the line. The comment opens in a sheet at the bottom of the screen.',
        'Put the cursor in the words of a comment, or press Ctrl+Alt+M (Cmd+Option+M on a Mac), to reply. Ctrl+Enter sends the reply.',
        'Choose Resolve when the comment is done. Review, then All comments, shows the resolved comments, and Reopen puts one back.',
        'The menu on a comment edits or deletes it. Ctrl+Z puts back a deleted comment.',
        'Copy link gives a link that opens the item at the comment, on this device.',
      ],
    },
    {
      title: 'Revise with Track changes',
      steps: [
        'Choose Mode, then Suggesting. New words are underlined and deleted words are struck through.',
        'Pick a pass under the text. Each pass has its own color, so you can see each round of revision.',
        'Accept or reject each change on its card in the margin, or under the text on a narrow screen. Review has Accept all changes and Reject all changes.',
        'Exports, shares and word counts use the text as if you accepted every change.',
        'For an editor, export as Word with Keep my tracked changes and Include my comments on.',
        'When the editor sends the file back, choose Search, then Import an editor’s changes. Their changes wait under the text.',
      ],
    },
    {
      title: 'Back up and move to a new computer',
      steps: [
        'In the Library, open the menu of a project card and choose Back up, then Download backup.',
        'Keep the file somewhere safe. The safety badge at the top of each screen shows when a project needs a backup.',
        'On the new computer, open Vlo and choose Import backup in the Library.',
        'For a copy that opens without Vlo, choose Download all my writing in Settings.',
      ],
    },
    {
      title: 'Use Vlo on all your devices',
      needsSharing: true,
      steps: [
        'Choose Sign in at the top of the screen, type your email, then type the 6-digit code from the email. A new account then asks for your name. Sync turns on.',
        'On your phone or another computer, open Vlo and sign in with the same email.',
        'Every project of the account comes to the new device, finished or in progress. A change on one device goes to the others.',
        'Words that two devices write offline both stay.',
        'Each account has its own projects. To have the projects of another account, or the ones you wrote with no account, choose Bring its projects here on the Account page.',
        'Sign out on a device that is not yours. It stops sync, and the projects of the account stay hidden until you sign in again. Delete my account is on the Account page.',
      ],
    },
    {
      title: 'Change your profile',
      needsSharing: true,
      steps: [
        'Choose your photo or your initials at the top of the screen, then choose Your profile.',
        'Add a photo, then drag it and zoom until the circle shows what you want.',
        'Change your name, or the name that Vlo greets you by in the Library.',
        'Type a pen name for the author of your new projects. A bio can fill the About the author page of a book.',
        'Choose Save profile. Your other devices show the change the next time Vlo opens.',
      ],
    },
    {
      title: 'Send feedback or a note to Sophie',
      needsSharing: true,
      steps: [
        'Choose Send feedback or Write to Sophie at the bottom of any screen, or in the menu of your photo.',
        'Pick idea, problem, praise, question or a personal note, type your message, and pick a rating if you want.',
        'Choose Send. Only what you type goes, never the text of your projects.',
        'You can send up to 10 messages in a day, with 30 seconds between messages.',
      ],
    },
    {
      title: 'Sync your devices with a link, with no account',
      needsSharing: true,
      steps: [
        'In Settings, under Devices, name this device and choose Sync my writing.',
        'On your phone, scan the code with the camera. On a computer, open the pairing link.',
        'Name the new device and choose Start sync. Your projects come to it.',
        'Vlo syncs when it opens, every minute while it shows, and when you leave it. Words that two devices write offline both stay.',
        'The sync server keeps only sealed copies, and it cannot read them.',
        'To stop, choose Stop sync on this device or Stop sync on all devices in Settings.',
      ],
    },
    {
      title: 'Export',
      steps: [
        'In a project, choose Export.',
        'Pick Word, PDF, EPUB, Rich Text, Markdown, Web page or Plain text, and this item or the whole project.',
        'A novel can use standard manuscript format. Poems keep every space and indent in each format.',
        'For Google Docs, export to Word, then open the file in Google Drive.',
        'To post on Substack, Medium, WordPress or another site, use Publish (the paper plane icon).',
        'For a printed book, open Book. Pick the trim size and the chapter style, and add a dedication or other pages. The preview shows each printed page, or the e-book on a reader or a phone. Then choose Export the book.',
      ],
    },
    {
      title: 'Publish to Substack, WordPress and other sites',
      steps: [
        'In a project, choose Publish (the paper plane icon), or search for Publish with Ctrl+K.',
        'Pick the site, such as Substack, Medium, WordPress, Ghost, AO3, Wattpad, DEV or Reddit, and this item or the whole project.',
        'Copy the title, the subtitle and the text, one at a time, and paste each one where the steps say. Each copy keeps what the site can show: poem lines, indents, headings and notes.',
        'For a WordPress site of your own, download the WordPress import file. In WordPress, choose Tools, Import, WordPress, and pick the file. The post comes in as a draft.',
        'Nothing leaves this device until you paste it. In a memoir, Use the aliases puts the alias in place of each real name that you marked.',
      ],
    },
    {
      title: 'Show how you wrote a project',
      steps: [
        'Vlo keeps an authorship record of each project. It counts the minutes and the characters that you type, paste, dictate, take from the AI and delete. It keeps no text.',
        'In Export, choose Download the record. Each device signs its part of the record with a key that stays on it.',
        'Give the file to a teacher, an editor or a contest. They open the verify page at /verify and drop the file there. The check runs in their browser and sends nothing.',
        'The check shows if someone changed the file. It cannot show who sat at the device.',
        'To prove when the record existed, turn on Add a public timestamp before you download it. Vlo sends one hash of the record to two free OpenTimestamps servers, and Bitcoin confirms it in a few hours. On the verify page, choose Check the timestamp to see the date.',
      ],
    },
    {
      title: 'Hide the text from people near you',
      steps: [
        'Choose Focus, then Hide the text, or press Ctrl+Shift+. (Command+Shift+. on a Mac). While the text is hidden, an eye button next to the timer shows it again.',
        'In the Focus menu, pick Blur the words or Cover the words with bars. Pick it again to show the text.',
        'Turn on Keep my paragraph clear to read only the paragraph that you type in. When you leave the text, it hides too.',
        'To write one sentence at a time, choose Focus, then Dim other sentences. Only the sentence with the cursor stays clear.',
        'Only the screen changes. Your words, the word count and each export stay the same, and a screen reader still reads the text.',
      ],
    },
    {
      title: 'Set a writing goal',
      steps: [
        'In Progress, turn on Track a daily goal and streak. Type the words for each day, or set a deadline.',
        'A deadline takes a date and the words that the project must have by then. Vlo divides the words left by the writing days left, and the bar shows how far you are.',
        'To cut a draft down, type a target under the words that the project has now. Each day then counts the words that you remove.',
        'While goals are on, a ring next to the timer shows the goal of today. Choose it to open Progress.',
        'Vlo counts words as Word and Scrivener do. “Well-known”, “and/or”, a web address and a time such as 10:30 are one word each. A dash between two words keeps them two words.',
      ],
    },
    {
      title: 'Sprint and take a month challenge',
      steps: [
        'Choose Timer, then Start a sprint. Pick the minutes and a word target. Only the words that you write in the sprint count.',
        'Pick No limit to write until you reach the target. Vlo asks if you want to end the sprint when you reach it.',
        'While a sprint runs, the timer shows your words so far. At the end, the result shows your words and the target.',
        'To time a session with no limit, choose Timer, then Stopwatch, no time limit. It counts up and shows the words that you add.',
        'In Progress, type the words for this month and choose Start a month challenge. The calendar shows the words of each day.',
      ],
    },
    {
      title: 'Write with a buddy',
      steps: [
        'Vlo introduces the buddy one time: pick one of five and give it a name. After Not now, choose Meet your buddy in the corner of the editor, or choose Buddy at the top.',
        'The buddy writes when you write. When you stop, it does small things, such as humming or a stretch, and it dozes after a minute. In the editor, drag the small buddy to any place, and pull its corner to resize it. Its cross leaves only its face there, and one click on the face brings the buddy back.',
        'Click the small buddy to open its window over your text. Move the window by its top bar, and pull an edge to resize it. Close, or Escape, goes back to your text. With the keys, the arrows move, and Shift and an arrow resize.',
        'The small buddy shows your words and characters of today, and a bar shows how near the buddy is to the end of its work. The window shows the counts of your project too. Note saves a quick note to the Inbox, typed or spoken. Sprint times a sprint. Ideas gives a writing prompt.',
        'In Chrome, Edge, Brave or Arc, choose Pop out. The buddy window stays on top of your other windows, and its face in the editor brings it back. In Safari, Pop out opens a small window. The minus and plus buttons zoom.',
        'The Vlo buddy extension counts your words on other sites, such as Google Docs. In its menu, mark a page as Creative writing or Essay, and allow the site when your browser asks. Only marked pages count. You can move, resize, hide and open the buddy there too. The words go to the project of Today when the buddy is open in Vlo.',
      ],
    },
    {
      title: 'Read what your buddy writes',
      steps: [
        'Your buddy writes its own poems, stories and essays, and your words move them forward. It keeps the title secret until the work is finished. Words that you delete take nothing away.',
        'Works shows the shelf with each finished work, and the shop. Coins buy most rooms and outfits, and some items open with the number of finished works.',
        'Open the buddy, then Works. A finished work gives one coin for each 10 words. Choose a room or an outfit to use it. Choose an outfit again to take it off.',
        'Each backup file holds your buddy, its works and its coins, and sync takes them to your other devices. A new device gets the same buddy, and two devices never count one coin twice.',
      ],
    },
    {
      title: 'Sprint with friends',
      needsSharing: true,
      steps: [
        'In Start a sprint, turn on Sprint with friends and type a nickname.',
        'Leave the room code empty to make a room, then give its six-letter code to your friends. They type it in the same place.',
        'Choose Room next to the timer to see the words of each writer. The room gets only your nickname and your count, never your text.',
      ],
    },
    {
      title: 'Plan with the views',
      steps: [
        'The tabs above the text show the views of your project.',
        'A novel has the Story Board and the Plot Grid. A double-click on a linked card opens its scene.',
        'A memoir has the Memory Timeline, by time or by theme, and the People screen.',
        'A poetry collection has Sequences, with as many named orders of the poems as you need.',
        'Every project has Submissions and Progress.',
        'In Submissions, Make a packet saves your pieces, cover letter, bio and synopsis in one zip and logs it as sent.',
      ],
    },
    {
      title: 'Keep research with the project',
      steps: [
        'At the end of the binder, Research takes images, PDFs, audio files and clippings. Add, then Files or Clipping.',
        'A clipping is text that you paste, with its link. Vlo keeps the link as text and never opens it.',
        'Research files stay in this browser. With sync on, files up to 2 MB go sealed to your other devices. The recordings of a memory never leave this device. Backups and “Download all my writing” include research, and exports leave it out.',
        'Vlo takes files up to 50 MB, and warns when the research of a project is over 100 MB.',
        'On a wide screen, choose Open beside in the item menu, or the Open beside button of a research file. The item or file shows next to the open item, and both texts save. Swap panes and Close pane are above it.',
      ],
    },
    {
      title: 'Plan with the Outline and the Codex',
      steps: [
        'Every project has the Outline: a table and index cards of the binder, with synopses, statuses and labels.',
        'Every project has the Codex: its characters, places, things and lore, with other names and a note.',
        'The browser does not mark Codex names as spelling mistakes. Show Codex names in Review underlines them.',
        'Exports and shares leave the Codex out. Only the Reader panel of the Assistant sends the notes of the names in its text.',
        'Open the Outline and the Codex from the More tab, or from the command menu.',
      ],
    },
    {
      title: 'Keep the facts of the story straight',
      steps: [
        'When an entry changes in the story, open it and choose Add a change, such as “Loses her left eye” from Scene 4. The change holds from that scene on. The cursor line and the Reader panel show the entry as it is at the open scene.',
        'Review also has Continuity check, which is off at first. In an English project, it marks a capital word in a sentence that is one letter away from a Codex name, such as “Mria” for “Mira”. In every project, it marks a name after the scene where its entry leaves the story. Put the cursor in the mark to see why, and choose Not a problem to keep it.',
        'In the binder, open the menu of a scene and choose Story date. Type a year, a month or a day, such as 1994-07. In a series, the Series page shows the dated scenes of every book on one Timeline, with the undated scenes after them.',
      ],
    },
    {
      title: 'Write a series',
      steps: [
        'In the Library, open the menu of a book and choose Add to a series. Make a new series or add the book to one.',
        'In the Codex of a book, open an entry and turn on Share with the series. Each book of the series then shows it.',
        'The Series page shows the books in order, their words, the mentions of each shared entry and the style sheet.',
        'A style sheet rule names a form to use and the forms to avoid. In an English book, the style check marks each form to avoid.',
        'A book that leaves the series keeps a copy of each shared entry whose names its text holds.',
      ],
    },
    {
      title: 'Keep real names private',
      steps: [
        'In a memoir, open People and choose Add person. Give each real name an alias.',
        'Select a name in the text and choose Mark as person, or use Mark all names before an export.',
        'A share-safe export, a share link and an AI request use the aliases in place of the real names.',
      ],
    },
    {
      title: 'Write a script',
      steps: [
        'Pick Script for a screenplay or a stage play. The binder has acts, sequences and scenes.',
        'Each line is one element: scene heading, action, character, parenthetical, dialogue, transition or lyric. The style menu on the toolbar and the / menu change it.',
        'Tab changes the element of the line. Enter starts the element that usually follows, so dialogue follows a character.',
        'On a character line, Vlo shows the rest of a Codex character name in grey. Enter takes the name.',
        'To change to a stage play, choose the page button above the text, then Script layout.',
        'Export gives a script PDF in Courier Prime on US Letter, a Fountain file or a Final Draft file. Import writing reads a Fountain file or a Final Draft file.',
      ],
    },
    {
      title: 'Write an essay, an article or a research paper',
      steps: [
        'Each section of the structure shows a short guide above the text. The guide tells you what goes in the section, and it is not part of your text.',
        'When a section has a word range, the guide shows it and tells you when you are under or over the range.',
        'To add a section such as Methods, Counterargument or Appendix, choose Add to binder, then Section with a guide.',
        'In an essay or an article, a section title such as Lede or Body paragraph 1 is a working label, and an export leaves it out. To show a title as a heading, open the options of the section in the binder and choose Title as a heading in exports.',
        'The References page (or Works Cited in MLA) lists every source of the project. Import a BibTeX or CSL JSON file there, change the style, or copy the list.',
        'In an export, the list goes where the References page is in the binder. When the text cites sources, the list shows only those sources.',
      ],
    },
    {
      title: 'Cite a source',
      steps: [
        'In Open writing, a memoir, an essay, an article or a research paper, choose Cite a source in Insert, or type /cite.',
        'Add a source, or import a BibTeX or CSL JSON file from Zotero or another reference manager.',
        'Type a page if you want one, then choose the source. The citation goes in at the cursor.',
        'Style sets APA 7, MLA 9 or Chicago author-date for each citation in the project. Type each title in the case that your style asks for.',
        'Each export ends with a list of the sources that it cites. A citation of a deleted source shows “[missing source]”, and Undo gives the source back.',
      ],
    },
    {
      title: 'Speak to write',
      steps: [
        'Put the cursor where the words go, then choose Speak to write in Review, the / menu or the command menu.',
        'Choose Speak and talk for as long as you like. Your words go in at the cursor each time that you pause. Choose Stop when you finish.',
        'The first time, Vlo downloads a speech model. Whisper small (252 MB) makes the fewest mistakes, and Whisper base (80 MB) is faster on an older device. You can change the model in Settings, under Speech to text.',
        'The model runs on this device. The audio never leaves it, and Vlo does not keep the audio.',
        'The authorship record counts these words as dictated, and they are your own words, with no AI mark.',
      ],
    },
    {
      title: 'Record a memory out loud',
      steps: [
        'In a memoir, put the cursor in a memory and choose Record a memory in Insert or the command menu.',
        'A card asks a question about one stage of your life. Choose Next or Shuffle for another question.',
        'Choose Record, answer out loud, then choose Stop. The recording stays with the memory, in its research files.',
        'Choose Turn into text to put your words in at the cursor. The first time, Vlo downloads the speech model, and the audio never leaves this device.',
        'To free the space, choose Delete the speech models in Settings, under Speech to text.',
      ],
    },
    {
      title: 'Choose an AI mode',
      steps: [
        'Each project starts in Pen mode. Pen mode loads no AI code.',
        'AI modes are off at first. To use them, turn on Offer AI modes in Settings, under AI. Then choose the AI mode button (Pen) to switch a project to Reader or Drafting mode.',
        'Reader mode gives feedback in the side panel only. Drafting mode writes a draft in the panel when you ask. Insert puts it in your text, and Vlo marks each AI word.',
        'The deep AI check in Insights needs Reader or Drafting mode too, because it loads a language model.',
        'Before each request, Vlo shows the exact text and where it goes. The network log lists each request.',
        'The authorship record counts each AI word, so you can show how much of the work is your own.',
      ],
    },
    {
      title: 'Share for reading',
      needsSharing: true,
      steps: [
        'In a project, choose Share. Pick the items and how long the link works.',
        'Choose Create link, then copy the link to your readers. They need no account.',
        'You can ask your readers up to 5 questions. They see them after the text.',
        'A reader selects words or taps a paragraph, then adds a comment, a reaction or both.',
        'The Feedback tab lists the replies of every link by item. Make a comment puts a reply on its words.',
        'Stop sharing ends the link at once.',
      ],
    },
    {
      title: 'Install Vlo and write offline',
      steps: [
        'In Chrome or Edge, choose the install button in the address bar.',
        'On an iPhone or iPad, tap Share in Safari, then Add to Home Screen.',
        'On a Mac with Safari, choose File, then Add to Dock.',
        'After one visit, Vlo opens and saves with no network.',
        'An installed Vlo is in the share menu of your phone or computer. Share a page or some text to Vlo, and it opens as a quick note.',
      ],
    },
    {
      title: 'Keep your writing safe in Safari',
      steps: [
        'Safari can clear the data of a website after 7 days with no visit.',
        'Add Vlo to the Home Screen or the Dock. The installed app keeps its data.',
        'Back up each project often. Settings shows if the browser protects Vlo data.',
      ],
    },
  ] satisfies GuideSection[],
  care: [
    'Writing about painful events can bring the feelings back. That is common, and you can stop at any time.',
    'Set a session timer before you start, and plan something calm for after you stop.',
    'Nothing leaves this device unless you choose it, so you can write the whole truth first and decide later what to share.',
  ],
  checkedOn: '2026-11-08',
  support: [
    {
      name: 'Find A Helpline',
      detail: 'A free directory of crisis lines in more than 175 countries, by chat, text or phone.',
      url: 'https://findahelpline.com/',
    },
    {
      name: '988 Suicide and Crisis Lifeline (USA)',
      detail: 'Call or text 988, or chat online, at any hour.',
      url: 'https://988lifeline.org/',
    },
    {
      name: 'Samaritans (UK and Ireland)',
      detail: 'Call 116 123 for free, at any hour.',
      url: 'https://www.samaritans.org/',
    },
  ] satisfies SupportLine[],
};
