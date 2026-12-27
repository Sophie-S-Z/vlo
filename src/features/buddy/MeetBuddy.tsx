import { RadioGroup } from 'radix-ui';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { BUDDIES, buddyOf, type BuddyId } from './buddies';
import { BuddySprite } from './BuddySprite';
import { cleanName, NAME_MAX, setBuddySettings, type BuddySettings } from './settings';

const TONE_NAMES = ['Light', 'Medium light', 'Medium deep', 'Deep'];
const TONE_SWATCH = ['#f3cfb0', '#d9a074', '#a8693f', '#6b4127'];

/**
 * The first meeting (design 8.2a): the writer picks one of the six buddies, then names it. Vlo suggests no
 * name. It sits in the page, not in a dialog, so it also works in the always-on-top window.
 */
export function MeetBuddy({
  settings,
  onDone,
  onLater,
}: {
  settings: BuddySettings;
  onDone: () => void;
  onLater: () => void;
}) {
  const id = useId();
  const [buddy, setBuddy] = useState<BuddyId>(settings.buddy ?? 'poet');
  const [tone, setTone] = useState(settings.tone);
  const [step, setStep] = useState<'pick' | 'name'>('pick');
  const [name, setName] = useState(settings.name);
  const chosen = buddyOf(buddy);
  const shownTone = tone < chosen.tones ? tone : 0;
  const clean = cleanName(name);
  const nameField = useRef<HTMLInputElement>(null);

  // The name step moves the focus to its field, so a keyboard writer types the name at once.
  useEffect(() => {
    if (step === 'name') nameField.current?.focus();
  }, [step]);

  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-5">
      <header className="grid gap-1">
        <h2 id={`${id}-title`} className="font-display text-2xl font-semibold">
          Meet your writing buddy
        </h2>
        <p className="text-sm text-muted">
          {step === 'pick'
            ? 'Your buddy types when you type, and naps when you stop. Pick the one that you like.'
            : `Give ${chosen.label.replace(/^The /, 'the ')} a name. You can change it later.`}
        </p>
      </header>

      {step === 'pick' ? (
        <>
          <RadioGroup.Root
            aria-label="Buddy"
            value={buddy}
            onValueChange={(value) => {
              setBuddy(value as BuddyId);
            }}
            className="grid grid-cols-3 gap-2"
          >
            {BUDDIES.map((b) => (
              <RadioGroup.Item
                key={b.id}
                value={b.id}
                aria-label={`${b.label}: ${b.looks}`}
                className={cn(
                  'grid justify-items-center gap-1.5 rounded-[var(--radius-card)] border border-rule p-2 text-sm transition-colors duration-(--dur-micro)',
                  'hover:border-muted data-[state=checked]:border-text data-[state=checked]:bg-surface',
                )}
              >
                <BuddySprite
                  buddy={b.id}
                  tone={b.tones > shownTone ? shownTone : 0}
                  name={b.label}
                  mood={b.id === buddy ? 'typing' : 'idle'}
                  size={64}
                  decorative
                />
                <span className="font-medium capitalize">{b.label.replace(/^The /, '')}</span>
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>

          {chosen.tones > 1 && (
            <div className="grid gap-2">
              <p id={`${id}-tone`} className="text-sm font-medium">
                Skin tone
              </p>
              <RadioGroup.Root
                aria-labelledby={`${id}-tone`}
                value={String(shownTone)}
                onValueChange={(value) => {
                  setTone(Number(value));
                }}
                className="flex gap-2"
              >
                {TONE_NAMES.map((toneName, i) => (
                  <RadioGroup.Item
                    key={toneName}
                    value={String(i)}
                    aria-label={toneName}
                    className="grid size-11 place-items-center rounded-full border border-rule data-[state=checked]:border-text data-[state=checked]:ring-2 data-[state=checked]:ring-text/20"
                  >
                    <span className="size-7 rounded-full" style={{ background: TONE_SWATCH[i] }} />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => {
                setStep('name');
              }}
            >
              Next
            </Button>
            <Button variant="ghost" onClick={onLater}>
              Not now
            </Button>
          </div>
        </>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (clean === null) return;
            setBuddySettings({ buddy, tone: shownTone, name: clean });
            onDone();
          }}
        >
          <div className="justify-self-center">
            <BuddySprite buddy={buddy} tone={shownTone} name={chosen.label} mood="cheer" size={128} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-name`}>What is your buddy&apos;s name?</Label>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={NAME_MAX}
              ref={nameField}
              autoComplete="off"
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={clean === null}>
              Done
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setStep('pick');
              }}
            >
              Back
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
