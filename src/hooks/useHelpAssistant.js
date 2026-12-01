import { useContext } from 'react';
import { HelpAssistantContext } from '../context/helpAssistantStore';

const FALLBACK_HELP_ASSISTANT = {
  userId: 'guest',
  userName: 'Pengguna',
  rawRoleId: '',
  userRole: 'cashier',
  permissions: null,
  messages: [],
  inputValue: '',
  setInputValue: () => {},
  isGenerating: false,
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
  toggleDrawer: () => {},
  sendPrompt: async () => {},
  stopStreaming: () => {},
  resetChat: () => {},
  quickPrompts: [],
  quickTopics: [],
  menuShortcuts: [],
  promptPlaceholder: 'Tanya soal transaksi, stok, laporan, atau pengaturan toko...',
  registerMainInputRef: () => {},
  focusMainInput: () => {},
};

/**
 * Shared hook that synchronizes PumpkinutFood Assistant chat history,
 * streaming state, Stop/Reset controls, and Slide-Over Drawer state
 * between the Topbar Drawer and the full PusatBantuanPage.
 */
export function useHelpAssistant() {
  const ctx = useContext(HelpAssistantContext);
  return ctx || FALLBACK_HELP_ASSISTANT;
}
