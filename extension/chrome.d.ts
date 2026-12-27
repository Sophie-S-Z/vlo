/* The few extension APIs that the Vlo extension uses. Chrome and Safari both give them as `chrome`. */

declare namespace chrome {
  namespace runtime {
    interface MessageSender {
      tab?: { id?: number; windowId?: number };
      /** 0 is the top frame of the tab. */
      frameId?: number;
    }
    function getManifest(): { content_scripts: { matches: string[] }[] };
    function sendMessage<T = unknown>(message: unknown): Promise<T>;
    const onMessage: {
      addListener(
        listener: (
          message: unknown,
          sender: MessageSender,
          reply: (answer: unknown) => void,
        ) => boolean | undefined,
      ): void;
    };
    const onInstalled: { addListener(listener: (details: { reason: string }) => void): void };
  }
  namespace action {
    function setBadgeText(badge: { tabId: number; text: string }): Promise<void>;
    function setBadgeBackgroundColor(badge: { tabId: number; color: string }): Promise<void>;
  }
  namespace permissions {
    interface Sites {
      origins: string[];
    }
    function contains(sites: Sites): Promise<boolean>;
    function request(sites: Sites): Promise<boolean>;
    function remove(sites: Sites): Promise<boolean>;
    const onAdded: { addListener(listener: () => void): void };
    const onRemoved: { addListener(listener: () => void): void };
  }
  namespace scripting {
    interface PageScript {
      id: string;
      js: string[];
      matches: string[];
      allFrames: boolean;
      matchOriginAsFallback: boolean;
      runAt: 'document_start';
    }
    function registerContentScripts(scripts: PageScript[]): Promise<void>;
    function unregisterContentScripts(filter: { ids: string[] }): Promise<void>;
    function executeScript(injection: {
      target: { tabId: number; allFrames?: boolean };
      files: string[];
    }): Promise<unknown>;
  }
  namespace storage {
    const local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  }
  namespace tabs {
    interface Tab {
      id?: number;
      url?: string;
      windowId?: number;
    }
    function query(filter: { active?: boolean; currentWindow?: boolean; url?: string[] }): Promise<Tab[]>;
    function sendMessage(tabId: number, message: unknown): Promise<unknown>;
    function update(tabId: number, change: { active: boolean }): Promise<Tab>;
    function create(options: { url: string }): Promise<Tab>;
    const onRemoved: { addListener(listener: (tabId: number) => void): void };
  }
  namespace windows {
    function get(windowId: number): Promise<{ state?: string }>;
    function update(windowId: number, change: { focused: boolean; state?: 'normal' }): Promise<unknown>;
    function create(options: { url: string; type: 'popup'; width: number; height: number }): Promise<unknown>;
  }
}
