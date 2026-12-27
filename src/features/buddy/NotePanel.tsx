import { Mic, Square } from 'lucide-react';
import { useId, useState } from 'react';
import { captureNote } from '@/features/capture/capture';
import { clock, LevelMeter, SpeechStatus } from '@/features/voice/SpeechParts';
import { useDictationTo } from '@/features/voice/useSpeech';
import type { Project } from '@/lib/db';
import { Button } from '@/ui/button';
import { Textarea } from '@/ui/textarea';

/** The text, then a space and the words that come after it. */
const joined = (text: string, more: string) => (text.trim() === '' ? more : `${text.trimEnd()} ${more}`);

/** Note (design 8.3): a quick note to the Inbox of the home project, typed or spoken. */
export function NotePanel({
  home,
  note,
  onNote,
}: {
  home: Project;
  note: string;
  onNote: (update: (text: string) => string) => void;
}) {
  const id = useId();
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState('');
  const dictation = useDictationTo(
    (words) => {
      onNote((text) => joined(text, words));
    },
    home.settings.language,
    () => undefined,
  );

  const save = async () => {
    try {
      await captureNote(home.id, { text: note });
      onNote(() => '');
      setError('');
      setSaved(`The note is in the Inbox of ${home.title}.`);
    } catch (problem) {
      setError(
        problem instanceof RangeError ? problem.message : 'Vlo could not save the note on this device.',
      );
    }
  };

  return (
    <div className="grid gap-3">
      <label htmlFor={`${id}-note`} className="text-sm font-medium">
        Note
      </label>
      <Textarea
        id={`${id}-note`}
        value={note}
        rows={6}
        onChange={(event) => {
          setCopied(false);
          setSaved('');
          onNote(() => event.target.value);
        }}
        placeholder="An idea, a line, a name to keep"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={note.trim() === ''} onClick={() => void save()}>
          Save to Inbox
        </Button>
        {dictation.listening ? (
          <Button variant="outline" onClick={() => void dictation.stop()}>
            <Square aria-hidden="true" className="size-4" />
            Stop
          </Button>
        ) : (
          <Button variant="outline" disabled={dictation.busy} onClick={() => void dictation.start()}>
            <Mic aria-hidden="true" className="size-4" />
            Speak
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={note.trim() === ''}
          onClick={(event) => {
            // The buddy window has a clipboard of its own. The browser refuses the one of a tab with no focus.
            const { clipboard } = (event.currentTarget.ownerDocument.defaultView ?? window).navigator;
            clipboard.writeText(note).then(
              () => {
                setCopied(true);
                setError('');
              },
              () => {
                setError('The browser did not copy the note. Select the text and copy it.');
              },
            );
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {(dictation.listening || dictation.stopping) && (
        <div className="grid gap-1.5">
          <p className="text-sm text-muted tabular-nums">
            <span role="status">{dictation.listening ? 'Listening' : 'Writing the last words'}</span>
            {dictation.listening ? `, ${clock(dictation.seconds)}` : ''}
          </p>
          <LevelMeter level={dictation.level} />
        </div>
      )}
      <p role="status" className="text-sm empty:hidden">
        {saved}
      </p>
      <SpeechStatus speech={dictation} />
      {dictation.problem && (
        <p role="alert" className="text-sm text-accent-text">
          {dictation.problem}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-accent-text">
          {error}
        </p>
      )}
      <p className="text-sm text-muted">
        Speak turns your voice into text on this device. Copy puts the note on the clipboard, so you can paste
        it into any page.
      </p>
    </div>
  );
}
