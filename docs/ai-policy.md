# Vlo AI policy

Version 4, 27 December 2026. The app shows these words at `/ai-policy` (`src/features/policy/aiPolicy.ts`). A
unit test keeps this file and the page the same.

1. **Vlo trains no model on your text.** Vlo has no AI model of its own to train. Your text is never
   collected to train or improve one.
2. **No Vlo server receives your manuscript text.** Vlo keeps your writing in this browser. An AI request goes
   straight from this browser to the engine you pick, and never through a Vlo server.
3. **With your own provider key, the provider’s terms apply, and Vlo shows them first.** Before a key for a
   free tier works, Vlo shows the data terms of that provider in plain words and asks you to agree. Before
   each request, Vlo shows the exact text and where it goes.
