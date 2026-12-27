import { RadioGroup } from 'radix-ui';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { BUDDIES, buddyOf, cleanName, NAME_MAX, type BuddyId } from './buddies';
import { BuddySprite } from './BuddySprite';
import { setBuddySettings, type BuddySettings } from './settings';
import { sceneOf, useCareer } from './works';

/**
 * The first meeting (design 8.2a): the writer picks one of the five buddies, then names it. Vlo suggests no
 * name. The introduction page and the buddy panel show it. It sits in the page, not in a dialog, so it also
 * works in the always-on-top window.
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
  const [buddy, setBuddy] = useState<BuddyId>(settings.buddy ?? 'bunny');
  const [step, setStep] = useState<'pick' | 'name'>('pick');
  const [name, setName] = useState(settings.name);
  const chosen = buddyOf(buddy);
  const career = useCareer();
  const clean = cleanName(name);
  const nameField = useRef<HTMLInputElement>(null);

  // The name step moves the focus to its field, so a keyboard writer types the name at once.
  useEffect(() => {
    if (step === 'name') nameField.current?.focus();
  }, [step]);

  return (
    <section aria-labelledby={`${id}-title`} className="@container grid gap-5">
      <header className="grid gap-1 @2xl:mb-3 @2xl:gap-3">
        <h1
          id={`${id}-title`}
          className="font-display text-2xl font-semibold tracking-[-0.01em] @2xl:text-5xl"
        >
          Meet your writing buddy
        </h1>
        <p className="text-sm text-muted @2xl:text-base">
          {step === 'pick'
            ? 'Your buddy writes when you write, and dozes when you stop. Your words help it finish its own books. Pick the one that you like.'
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
            className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2 @2xl:grid-cols-5"
          >
            {BUDDIES.map((b) => (
              <RadioGroup.Item
                key={b.id}
                value={b.id}
                aria-label={`${b.label}: ${b.looks}. ${b.writes}`}
                className={cn(
                  'grid content-start justify-items-center gap-1.5 rounded-[var(--radius-card)] border border-rule p-2 text-sm transition-colors duration-(--dur-micro)',
                  'hover:border-muted data-[state=checked]:border-text data-[state=checked]:bg-surface',
                )}
              >
                <BuddySprite
                  scene={sceneOf(career, b.id)}
                  name={b.label}
                  mood={b.id === buddy ? 'typing' : 'idle'}
                  view="desk"
                  decorative
                />
                <span className="font-medium first-letter:uppercase">{b.label.replace(/^The /, '')}</span>
                <span className="text-xs text-muted">{b.writes}</span>
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => {
                setStep('name');
              }}
            >
              Next
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setBuddySettings({ introduced: true });
                onLater();
              }}
            >
              Not now
            </Button>
          </div>
        </>
      ) : (
        <form
          className="grid w-full max-w-sm gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (clean === null) return;
            setBuddySettings({ buddy, name: clean, namedAt: Date.now() });
            onDone();
          }}
        >
          <div>
            <BuddySprite scene={sceneOf(career, buddy)} name={chosen.label} mood="cheer" view="room" />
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
