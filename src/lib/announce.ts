/**
 * The one polite live region's message. Rows, bulk runs and the Welcome steps all speak through
 * it, so VoiceOver hears each outcome once. Toasts speak through Sonner's own region instead.
 */
export interface Announcement {
  text: string;
  /** Changes with every call, so the same words said twice are read twice. */
  id: number;
}

type Listener = (announcement: Announcement) => void;

export function createAnnouncer() {
  let current: Announcement = { text: "", id: 0 };
  const listeners = new Set<Listener>();
  return {
    announce(text: string) {
      current = { text, id: current.id + 1 };
      listeners.forEach((listener) => listener(current));
    },
    current: () => current,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const announcer = createAnnouncer();

/** Says `text` through the live region (mounted once, by `<Announcer />` in App). */
export const announce = (text: string) => announcer.announce(text);
export const currentAnnouncement = () => announcer.current();
export const subscribeAnnouncements = (listener: Listener) => announcer.subscribe(listener);
