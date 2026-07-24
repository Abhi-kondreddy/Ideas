import { create } from "zustand";

// Lightweight, non-persisted UI state shared across components (e.g. opening
// the global Reminders modal from both the top bar and the dashboard).
interface UIState {
  remindersOpen: boolean;
  openReminders: () => void;
  closeReminders: () => void;
}

export const useUI = create<UIState>((set) => ({
  remindersOpen: false,
  openReminders: () => set({ remindersOpen: true }),
  closeReminders: () => set({ remindersOpen: false }),
}));
