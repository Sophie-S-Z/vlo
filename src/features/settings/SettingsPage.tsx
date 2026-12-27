import { lazy, Suspense, useId, useRef, useState } from 'react';
import { useMotionAllowed, usePreferences } from '@/app/PreferencesProvider';
import { RESOLVED_THEMES, type ResolvedTheme, type ThemeChoice } from '@/app/preferences';
import { THEMES, themeHint, themeLabel } from '@/app/themes';
import { withViewTransition } from '@/ui/motion';
import { RadioGroup, RadioGroupItem } from '@/ui/radio-group';
import { Switch } from '@/ui/switch';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';
import { Check } from 'lucide-react';
import { Button } from '@/ui/button';
import { showGuideAgain, useGuide } from '@/features/onboarding/Guide';
import { ComfortSettings } from './ComfortSettings';
import { StorageHealth } from './StorageHealth';
import { FolderSave } from '@/features/backup/FolderSave';
import { WalkawayExport } from '@/features/backup/WalkawayExport';
import { SafariSteps } from '@/features/backup/SafariSteps';
import { setWritingPrefs, useWritingPrefs } from '@/features/editor/writingPrefs';
import { useDocumentTitle } from '@/app/useDocumentTitle';
import { UsageSettings } from '@/features/usage/UsageSettings';
import { sharingReady } from '@/features/share/rpc';
import { Link } from 'react-router';
import { SpeechSettings, VoiceSettings } from '@/features/voice/SpeechSettings';
import { GrammarSettings } from '@/features/grammar/GrammarSettings';
import { TextShortcutSettings } from './TextShortcutSettings';

// Sync loads with Settings only when it opens, so the first screen stays small.
const DevicesSection = lazy(async () => ({
  default: (await import('@/features/sync/DevicesSection')).DevicesSection,
}));

// The toolbar and key settings load the tool list, so they load when Settings opens.
const ToolbarSettings = lazy(async () => ({
  default: (await import('./KeyboardSettings')).ToolbarSettings,
}));
const KeyboardSettings = lazy(async () => ({
  default: (await import('./KeyboardSettings')).KeyboardSettings,
}));

/** The plain themes, as rows. The atmospheres follow as pictures. */
const PLAIN_THEMES: readonly ThemeChoice[] = [
  'system',
  ...RESOLVED_THEMES.filter((theme) => !THEMES[theme].atmosphere),
];
const ATMOSPHERES: readonly ResolvedTheme[] = RESOLVED_THEMES.filter((theme) => THEMES[theme].atmosphere);

/** A small page in a theme's own colors. The theme variables apply to any element with `data-theme`. */
function ThemeSwatch({ theme }: { theme: ResolvedTheme }) {
  return (
    <span
      data-theme={theme}
      className="flex h-8 w-12 items-center justify-center gap-1 rounded-md border border-rule bg-bg font-display text-sm text-text"
    >
      Aa
      <span className="size-1.5 rounded-full bg-accent" />
    </span>
  );
}

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-rule py-6">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SettingSwitch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <Switch id={id} checked={checked} aria-describedby={`${id}-hint`} onCheckedChange={onChange} />
      <div className="grid gap-0.5">
        <label htmlFor={id} className="cursor-pointer">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const guide = useGuide();
  useDocumentTitle('Settings');
  const { prefs, resolvedTheme, setTheme, setCalm } = usePreferences();
  const motion = useMotionAllowed();
  const [announcement, setAnnouncement] = useState('');
  const calmId = useId();
  const calmHintId = useId();
  const themes = useRef<HTMLDivElement>(null);
  const writing = useWritingPrefs();

  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-4xl font-semibold">Settings</h1>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="mt-6">
        <Section title="Theme">
          <RadioGroup
            ref={themes}
            aria-label="Theme"
            value={prefs.theme}
            onValueChange={(value) => {
              const choice = value as ThemeChoice;
              // The new theme grows from the radio the writer chose. Safari does not focus a clicked
              // button, so the radio comes from the group, by its value, for a click and a key alike.
              const rect = themes.current
                ?.querySelector(`[role="radio"][value="${CSS.escape(choice)}"]`)
                ?.getBoundingClientRect();
              const origin = rect
                ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
                : undefined;
              withViewTransition(
                motion,
                () => {
                  setTheme(choice);
                },
                { origin, className: 'vlo-theme-reveal' },
              );
              setAnnouncement(`Theme set to ${themeLabel(choice)}.`);
            }}
          >
            {PLAIN_THEMES.map((choice) => {
              const id = `theme-${choice}`;
              return (
                <div key={choice} className="flex min-h-11 items-start gap-3">
                  <RadioGroupItem id={id} value={choice} aria-describedby={`${id}-hint`} className="mt-0.5" />
                  <div className="grid flex-1 gap-0.5">
                    <label htmlFor={id} className="cursor-pointer">
                      {themeLabel(choice)}
                    </label>
                    <span id={`${id}-hint`} className="text-sm text-muted">
                      {themeHint(choice)}
                    </span>
                  </div>
                  {/* System shows Paper with Ink over its lower right half. */}
                  <span aria-hidden="true" className="relative shrink-0">
                    <ThemeSwatch theme={choice === 'system' ? 'paper' : choice} />
                    {choice === 'system' && (
                      <span className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">
                        <ThemeSwatch theme="ink" />
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
            <h3 className="mt-5 font-display text-lg font-semibold">Atmospheres</h3>
            <p className="-mt-1 mb-1 text-sm text-muted">
              A photograph behind your work, with colors to match. It drifts slowly while you rest, and stays
              still in Calm mode.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ATMOSPHERES.map((theme) => {
                const id = `theme-${theme}`;
                return (
                  <RadioGroupPrimitive.Item
                    key={theme}
                    id={id}
                    value={theme}
                    aria-describedby={`${id}-hint`}
                    className="group grid content-start gap-1.5 rounded-lg p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span
                      aria-hidden="true"
                      data-theme={theme}
                      className="vlo-atmosphere-preview relative flex aspect-[16/10] items-end overflow-hidden rounded-md border border-rule p-2 text-text group-data-[state=checked]:ring-2 group-data-[state=checked]:ring-accent"
                    >
                      <span className="flex items-center gap-1.5 rounded-md bg-bg px-2 py-1 shadow-sm">
                        <span className="font-display text-base leading-none font-semibold">Aa</span>
                        <span className="size-1.5 rounded-full bg-accent" />
                      </span>
                      {prefs.theme === theme && (
                        <span className="absolute top-1.5 right-1.5 rounded-full bg-accent p-0.5 text-on-accent">
                          <Check className="size-3" />
                        </span>
                      )}
                    </span>
                    <span className="px-0.5 text-sm text-text">{THEMES[theme].label}</span>
                    <span id={`${id}-hint`} className="px-0.5 text-xs text-muted">
                      {THEMES[theme].hint}
                    </span>
                  </RadioGroupPrimitive.Item>
                );
              })}
            </div>
          </RadioGroup>
          <p className="mt-3 text-sm text-muted">
            Showing: <span className="text-text">{themeLabel(resolvedTheme)}</span>
          </p>
        </Section>

        <Section title="Motion">
          <div className="flex items-start gap-3">
            <Switch
              id={calmId}
              checked={prefs.calm}
              aria-describedby={calmHintId}
              onCheckedChange={(on) => {
                setCalm(on);
                setAnnouncement(on ? 'Calm mode on.' : 'Calm mode off.');
              }}
            />
            <div className="grid gap-0.5">
              <label htmlFor={calmId} className="cursor-pointer">
                Calm mode
              </label>
              <p id={calmHintId} className="text-sm text-muted">
                Turns off decorative motion, sound and 3D effects. Vlo also does this when your device asks
                for reduced motion.
              </p>
            </div>
          </div>
        </Section>

        <Section title="Reading comfort">
          <ComfortSettings onAnnounce={setAnnouncement} />
        </Section>

        <Section title="Writing">
          <div className="grid gap-5">
            <SettingSwitch
              label="Smart punctuation in prose"
              hint={
                'Turns straight quotes into curly quotes, -- into an em dash and ... into an ellipsis as you type. Backspace right after a change puts back what you typed.'
              }
              checked={writing.smartProse}
              onChange={(on) => {
                setWritingPrefs({ smartProse: on });
                setAnnouncement(on ? 'Smart punctuation in prose on.' : 'Smart punctuation in prose off.');
              }}
            />
            <SettingSwitch
              label="Smart punctuation in poems"
              hint="Off at first, so every character in a poem stays as you type it."
              checked={writing.smartPoems}
              onChange={(on) => {
                setWritingPrefs({ smartPoems: on });
                setAnnouncement(on ? 'Smart punctuation in poems on.' : 'Smart punctuation in poems off.');
              }}
            />
            <SettingSwitch
              label="Show all tools in the toolbar"
              hint="When this is off, the toolbar shows the main tools only, and the More menu holds the others."
              checked={writing.toolLevel === 'full'}
              onChange={(on) => {
                setWritingPrefs({ toolLevel: on ? 'full' : 'simple' });
                setAnnouncement(on ? 'All tools in the toolbar.' : 'Main tools in the toolbar.');
              }}
            />
            <SettingSwitch
              label="Complete Codex names"
              hint="After three letters of a Codex name, the rest shows faintly, and Tab takes it. @ lists your Codex and items."
              checked={writing.codexCompletion}
              onChange={(on) => {
                setWritingPrefs({ codexCompletion: on });
                setAnnouncement(on ? 'Codex name completion on.' : 'Codex name completion off.');
              }}
            />
            <SettingSwitch
              label="Show where I stopped"
              hint="When you open an item after 8 hours or more, a line over the text shows the last sentence before the cursor."
              checked={writing.pickUpLine}
              onChange={(on) => {
                setWritingPrefs({ pickUpLine: on });
                setAnnouncement(
                  on ? 'The line where you stopped shows.' : 'The line where you stopped does not show.',
                );
              }}
            />
            <TextShortcutSettings onAnnounce={setAnnouncement} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid gap-0.5">
                <p className="text-sm font-medium">Getting-started guide</p>
                <p className="text-sm text-muted">
                  A short guide above the text shows the basics, one step at a time.
                </p>
              </div>
              <Button
                variant="outline"
                disabled={!guide.closed}
                onClick={() => {
                  showGuideAgain();
                  setAnnouncement('The guide shows again above the text.');
                }}
              >
                Show the guide again
              </Button>
            </div>
          </div>
        </Section>

        <Section title="Toolbar" id="toolbar">
          <Suspense fallback={null}>
            <ToolbarSettings />
          </Suspense>
        </Section>

        <Section title="Keyboard" id="keyboard">
          <Suspense fallback={null}>
            <KeyboardSettings onAnnounce={setAnnouncement} />
          </Suspense>
        </Section>

        <Section title="Spelling and grammar" id="grammar">
          <GrammarSettings onAnnounce={setAnnouncement} />
        </Section>

        <Section title="AI" id="ai">
          <SettingSwitch
            label="Offer AI modes"
            hint="Off at first, so every project stays in Pen mode with no AI. On, the AI mode button of a project offers Reader and Drafting too. Vlo marks each AI word and counts it in the authorship record."
            checked={writing.aiModes}
            onChange={(on) => {
              setWritingPrefs({ aiModes: on });
              setAnnouncement(on ? 'AI modes on.' : 'AI modes off.');
            }}
          />
        </Section>

        <Section title="Speech to text">
          <SpeechSettings onAnnounce={setAnnouncement} />
        </Section>

        <Section title="Natural voices">
          <VoiceSettings onAnnounce={setAnnouncement} />
        </Section>

        <Section title="Storage">
          <StorageHealth />
        </Section>

        <Section title="Backups">
          <p className="text-sm text-muted">
            A backup is one .vlo.zip file with a whole project. Back up a project from the menu on its card in
            the Library, or with Back up project in the command menu. To move a project to another device,
            choose Import backup in the Library there.
          </p>
          <FolderSave />
          <WalkawayExport />
          <SafariSteps closable={false} className="mt-4" />
        </Section>

        {sharingReady() && (
          <Section title="Account">
            <p className="text-muted">
              Sign in to keep every project the same on your phone, your laptop and any other device.
            </p>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              <Link to="/account" className="underline">
                Sign in and sync
              </Link>
              <Link to="/send-feedback" state={{ from: '/settings' }} className="underline">
                Send feedback or a note to Sophie, who makes Vlo
              </Link>
            </p>
          </Section>
        )}

        <Section title="Devices" id="devices">
          <Suspense fallback={<p className="text-sm text-muted">Loading your devices.</p>}>
            <DevicesSection />
          </Suspense>
        </Section>

        <Section title="Usage counts">
          <UsageSettings />
        </Section>
      </div>
    </div>
  );
}
