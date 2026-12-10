import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXIT_CONFIRM_MESSAGE,
  EXIT_CONFIRM_WINDOW_MS,
  pushTabHistory,
  resolveSystemBackAction,
  shouldInterceptSystemBack,
  type PhoneBackSnapshot
} from './backNavigationEngine';

function createCleanHomeState(overrides: Partial<PhoneBackSnapshot> = {}): PhoneBackSnapshot {
  return {
    activeTab: 'shield',
    tabHistory: [],
    hasTempAllowSheet: false,
    hasWifiPicker: false,
    showCustomPause: false,
    dnsTestExpanded: false,
    shieldHubTab: 'health',
    logSubTab: 'live',
    statsMode: 'domains',
    selectedAppPkg: null,
    logSearch: '',
    logFilter: 'all',
    listsSubTab: 'sources',
    settingsSub: 'system',
    exitArmedUntilMs: 0,
    ...overrides
  };
}

test('pushTabHistory records chronological tab transitions without consecutive duplicates', () => {
  let history = pushTabHistory([], 'shield', 'log');
  assert.deepEqual(history, ['shield']);
  history = pushTabHistory(history, 'log', 'settings');
  assert.deepEqual(history, ['shield', 'log']);
  history = pushTabHistory(history, 'settings', 'settings');
  assert.deepEqual(history, ['shield', 'log']);
  history = pushTabHistory(history, 'settings', 'lists');
  assert.deepEqual(history, ['shield', 'log', 'settings']);
});

test('resolveSystemBackAction dismisses search, filters, expanded panels and sub-tabs before popping tab history', () => {
  const now = 10_000;
  // Log tab: search -> filter -> tab pop
  let state = createCleanHomeState({
    activeTab: 'log',
    tabHistory: ['shield'],
    logSearch: 'doubleclick',
    logFilter: 'blocked'
  });
  assert.deepEqual(resolveSystemBackAction(state, now), { type: 'clear_log_search' });
  state = { ...state, logSearch: '' };
  assert.deepEqual(resolveSystemBackAction(state, now), { type: 'reset_log_filter' });
  state = { ...state, logFilter: 'all' };
  assert.deepEqual(resolveSystemBackAction(state, now), {
    type: 'pop_tab',
    targetTab: 'shield',
    nextHistory: []
  });

  // Home tab: custom pause -> expanded DNS test -> non-default hub pill
  let home = createCleanHomeState({
    showCustomPause: true,
    dnsTestExpanded: true,
    shieldHubTab: 'battery'
  });
  assert.deepEqual(resolveSystemBackAction(home, now), { type: 'dismiss_custom_pause' });
  home = { ...home, showCustomPause: false };
  assert.deepEqual(resolveSystemBackAction(home, now), { type: 'collapse_dns_test' });
  home = { ...home, dnsTestExpanded: false };
  assert.deepEqual(resolveSystemBackAction(home, now), { type: 'reset_shield_hub' });
});

test('shouldInterceptSystemBack yields to open dialogs and disables itself during 2s Predictive Back exit window', () => {
  const now = 50_000;
  // Open dialog must NOT be intercepted by main BackHandler
  assert.equal(
    shouldInterceptSystemBack(createCleanHomeState({ hasWifiPicker: true }), now),
    false
  );
  assert.equal(
    shouldInterceptSystemBack(createCleanHomeState({ hasTempAllowSheet: true }), now),
    false
  );

  // Clean Home: 1st swipe is intercepted and arms 2s window
  const cleanHome = createCleanHomeState();
  assert.equal(shouldInterceptSystemBack(cleanHome, now), true);
  const firstAction = resolveSystemBackAction(cleanHome, now);
  assert.deepEqual(firstAction, {
    type: 'arm_exit',
    message: EXIT_CONFIRM_MESSAGE,
    armedUntilMs: now + EXIT_CONFIRM_WINDOW_MS
  });

  // Inside 2s window: BackHandler disables itself for native Android 16 Predictive Back exit
  const armedHome = createCleanHomeState({ exitArmedUntilMs: now + EXIT_CONFIRM_WINDOW_MS });
  assert.equal(shouldInterceptSystemBack(armedHome, now + 900), false);
  assert.deepEqual(resolveSystemBackAction(armedHome, now + 900), { type: 'allow_system_exit' });

  // After 2s window expires: protection re-arms automatically
  assert.equal(shouldInterceptSystemBack(armedHome, now + EXIT_CONFIRM_WINDOW_MS + 1), true);
});
