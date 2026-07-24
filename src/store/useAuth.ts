import { create } from "zustand";
import {
  readAuthMeta,
  createProfile as createProfileMeta,
  removeProfile as removeProfileMeta,
  profileHasPin,
  verifyPin,
  setPin as setPinMeta,
} from "../auth";
import { useStore } from "./useStore";

interface AuthUiState {
  users: string[];
  currentUser: string;
  modalOpen: boolean;
  refresh: () => void;
  openModal: () => void;
  closeModal: () => void;
  create: (name: string, pin?: string) => void;
  switchTo: (userId: string, pin?: string) => boolean;
  remove: (userId: string) => void;
  setPin: (userId: string, pin: string) => void;
  hasPin: (userId: string) => boolean;
}

export const useAuth = create<AuthUiState>((set, get) => ({
  ...(() => {
    const m = readAuthMeta();
    return { users: m.users, currentUser: m.currentUser };
  })(),
  modalOpen: false,

  refresh: () => {
    const m = readAuthMeta();
    set({ users: m.users, currentUser: m.currentUser });
  },
  openModal: () => set({ modalOpen: true }),
  closeModal: () => set({ modalOpen: false }),

  create: (name, pin) => {
    const id = createProfileMeta(name, pin);
    useStore.getState().switchUser(id);
    get().refresh();
    set({ modalOpen: false });
  },

  switchTo: (userId, pin) => {
    if (profileHasPin(userId) && !verifyPin(userId, pin || "")) {
      return false;
    }
    useStore.getState().switchUser(userId);
    get().refresh();
    set({ modalOpen: false });
    return true;
  },

  remove: (userId) => {
    removeProfileMeta(userId);
    const m = readAuthMeta();
    useStore.getState().switchUser(m.currentUser);
    get().refresh();
  },

  setPin: (userId, pin) => {
    setPinMeta(userId, pin);
    get().refresh();
  },

  hasPin: (userId) => profileHasPin(userId),
}));
