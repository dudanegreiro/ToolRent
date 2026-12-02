import AsyncStorage from '@react-native-async-storage/async-storage';
import { createRemoteCache } from './remoteCache';

export const remoteCache = createRemoteCache({
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => AsyncStorage.setItem(key, value),
    removeItem: (key) => AsyncStorage.removeItem(key),
    getAllKeys: () => AsyncStorage.getAllKeys(),
});
