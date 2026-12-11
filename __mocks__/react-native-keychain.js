// In-memory stand-in for the native Keychain / Keystore in Jest.
const store = new Map();

module.exports = {
  ACCESSIBLE: {
    AFTER_FIRST_UNLOCK: 'AccessibleAfterFirstUnlock',
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AccessibleAfterFirstUnlockThisDeviceOnly',
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  setGenericPassword: jest.fn(async (username, password, options = {}) => {
    store.set(options.service ?? 'default', { username, password });
    return { service: options.service, storage: 'mock' };
  }),
  getGenericPassword: jest.fn(async (options = {}) => {
    const entry = store.get(options.service ?? 'default');
    return entry ? { ...entry, service: options.service, storage: 'mock' } : false;
  }),
  resetGenericPassword: jest.fn(async (options = {}) =>
    store.delete(options.service ?? 'default'),
  ),
  __reset: () => store.clear(),
};
