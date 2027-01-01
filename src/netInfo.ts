import NetInfo from '@react-native-community/netinfo';

// Use the system's network status without making any background probe requests.
// Configured once, here: doing it again would drop everyone's listeners.
NetInfo.configure({ reachabilityShouldRun: () => false });

export default NetInfo;
