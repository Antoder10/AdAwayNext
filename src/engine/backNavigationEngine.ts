export type PhoneBackTab = 'shield' | 'log' | 'lists' | 'settings';

export interface PhoneBackSnapshot {
  activeTab: PhoneBackTab;
  tabHistory: PhoneBackTab[];
  // Modals / overlays (highest priority; in Compose handled by DialogProperties.dismissOnBackPress)
  hasTempAllowSheet: boolean;
  hasWifiPicker: boolean;
  // Temporary / expanded states per tab
  showCustomPause: boolean;
  dnsTestExpanded: boolean;
  shieldHubTab: 'health' | 'diagnostics' | 'battery' | 'apps';
  logSubTab: 'live' | 'stats';
  statsMode: 'domains' | 'apps';
  selectedAppPkg: string | null;
  logSearch: string;
  logFilter: 'all' | 'blocked' | 'allowed';
  listsSubTab: 'sources' | 'wildcard';
  settingsSub: 'system' | 'apps';
  // Double-back exit confirmation window (~2000ms)
  exitArmedUntilMs: number;
}

export type BackResolutionAction =
  | { type: 'dismiss_temp_allow_sheet' }
  | { type: 'dismiss_wifi_picker' }
  | { type: 'dismiss_custom_pause' }
  | { type: 'collapse_dns_test' }
  | { type: 'reset_shield_hub' }
  | { type: 'clear_log_search' }
  | { type: 'reset_log_filter' }
  | { type: 'clear_selected_app' }
  | { type: 'reset_stats_mode' }
  | { type: 'reset_log_subtab' }
  | { type: 'reset_lists_subtab' }
  | { type: 'reset_settings_sub' }
  | { type: 'pop_tab'; targetTab: PhoneBackTab; nextHistory: PhoneBackTab[] }
  | { type: 'go_home' }
  | { type: 'arm_exit'; message: string; armedUntilMs: number }
  | { type: 'allow_system_exit' };

export const EXIT_CONFIRM_WINDOW_MS = 2000;
export const EXIT_CONFIRM_MESSAGE = 'Scorri ancora indietro per uscire';

export function pushTabHistory(
  history: PhoneBackTab[],
  currentTab: PhoneBackTab,
  nextTab: PhoneBackTab,
  maxDepth = 16
): PhoneBackTab[] {
  if (currentTab === nextTab) return history;
  // Avoid redundant consecutive duplicates and keep history bounded
  const withoutCurrentDup =
    history[history.length - 1] === currentTab ? history : [...history, currentTab];
  return withoutCurrentDup.slice(-maxDepth);
}

export function shouldInterceptSystemBack(state: PhoneBackSnapshot, nowMs: number): boolean {
  // Never intercept when a modal dialog/sheet is open: native dismissOnBackPress owns it.
  if (state.hasTempAllowSheet || state.hasWifiPicker) {
    return false;
  }
  const hasInternalState = hasDismissibleInternalState(state);
  if (hasInternalState || state.tabHistory.length > 0 || state.activeTab !== 'shield') {
    return true;
  }
  // On clean Home: intercept first swipe to arm exit, disable BackHandler during the 2s window
  // so the second swipe triggers native Android 16 Predictive Back exit seamlessly.
  return nowMs >= state.exitArmedUntilMs;
}

export function hasDismissibleInternalState(state: PhoneBackSnapshot): boolean {
  if (state.activeTab === 'shield') {
    return state.showCustomPause || state.dnsTestExpanded || state.shieldHubTab !== 'health';
  }
  if (state.activeTab === 'log') {
    if (state.logSubTab === 'live') {
      return state.logSearch.trim().length > 0 || state.logFilter !== 'all';
    }
    return true; // stats sub-tab, selectedAppPkg, or statsMode
  }
  if (state.activeTab === 'lists') {
    return state.listsSubTab !== 'sources';
  }
  if (state.activeTab === 'settings') {
    return state.settingsSub !== 'system';
  }
  return false;
}

export function resolveSystemBackAction(
  state: PhoneBackSnapshot,
  nowMs: number
): BackResolutionAction {
  // 1. Modals / sheets first (simulated in web preview; handled natively by AlertDialog on Android)
  if (state.hasTempAllowSheet) {
    return { type: 'dismiss_temp_allow_sheet' };
  }
  if (state.hasWifiPicker) {
    return { type: 'dismiss_wifi_picker' };
  }

  // 2. Temporary states, search bars, filters, expanded panels & sub-tabs on current tab
  if (state.activeTab === 'shield') {
    if (state.showCustomPause) return { type: 'dismiss_custom_pause' };
    if (state.dnsTestExpanded) return { type: 'collapse_dns_test' };
    if (state.shieldHubTab !== 'health') return { type: 'reset_shield_hub' };
  } else if (state.activeTab === 'log') {
    if (state.logSubTab === 'live') {
      if (state.logSearch.trim().length > 0) return { type: 'clear_log_search' };
      if (state.logFilter !== 'all') return { type: 'reset_log_filter' };
    } else {
      if (state.selectedAppPkg) return { type: 'clear_selected_app' };
      if (state.statsMode !== 'domains') return { type: 'reset_stats_mode' };
      return { type: 'reset_log_subtab' };
    }
  } else if (state.activeTab === 'lists') {
    if (state.listsSubTab !== 'sources') return { type: 'reset_lists_subtab' };
  } else if (state.activeTab === 'settings') {
    if (state.settingsSub !== 'system') return { type: 'reset_settings_sub' };
  }

  // 3. Pop chronological tab back stack
  if (state.tabHistory.length > 0) {
    const nextHistory = state.tabHistory.slice(0, -1);
    const targetTab = state.tabHistory[state.tabHistory.length - 1];
    return { type: 'pop_tab', targetTab, nextHistory };
  }

  // 4. Fallback to Home tab if not already on Home
  if (state.activeTab !== 'shield') {
    return { type: 'go_home' };
  }

  // 5. Double-back-to-exit protection on clean Home (Predictive Back friendly)
  if (nowMs < state.exitArmedUntilMs) {
    return { type: 'allow_system_exit' };
  }
  return {
    type: 'arm_exit',
    message: EXIT_CONFIRM_MESSAGE,
    armedUntilMs: nowMs + EXIT_CONFIRM_WINDOW_MS
  };
}
