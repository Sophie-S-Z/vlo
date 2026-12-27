/* The few extension APIs that the Vlo extension uses. Chrome and Safari both give them as `chrome`. */

declare namespace chrome {
  namespace runtime {
    interface MessageSender {
      tab?: { id?: number; windowId?: number };
    }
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
    function query(filter: { active?: boolean; currentWindow?: boolean }): Promise<Tab[]>;
    function sendMessage(tabId: number, message: unknown): Promise<unknown>;
    function update(tabId: number, change: { active: boolean }): Promise<Tab>;
    function create(options: { url: string }): Promise<Tab>;
    const onRemoved: { addListener(listener: (tabId: number) => void): void };
  }
  namespace windows {
    function update(windowId: number, change: { focused: boolean }): Promise<unknown>;
  }
}
