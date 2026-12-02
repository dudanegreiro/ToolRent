import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '@/theme';

export type NavigationItem = 'Perfil' | 'Anunciar' | 'Meus anúncios' | 'Aluguéis' | 'Explorar';

type NavigationOption = {
    label: NavigationItem;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
};

type BottomNavBarProps = {
    activeItem: NavigationItem;
    onItemPress: (item: NavigationItem) => void;
};

const navigationOptions: NavigationOption[] = [
    { label: 'Perfil', icon: 'account-outline' },
    { label: 'Anunciar', icon: 'plus-circle-outline' },
    { label: 'Meus anúncios', icon: 'clipboard-text-outline' },
    { label: 'Aluguéis', icon: 'calendar-check-outline' },
    { label: 'Explorar', icon: 'compass-outline' },
];

export default function BottomNavBar({ activeItem, onItemPress }: BottomNavBarProps) {
    return (
        <View style={styles.navbar}>
            {navigationOptions.map((item) => {
                const isActive = activeItem === item.label;

                return (
                    <TouchableOpacity
                        key={item.label}
                        style={styles.navItem}
                        onPress={() => onItemPress(item.label)}
                        activeOpacity={0.75}
                        accessibilityRole="tab"
                        accessibilityLabel={item.label}
                        accessibilityState={{ selected: isActive }}
                    >
                        <MaterialCommunityIcons
                            name={item.icon}
                            size={23}
                            color={isActive ? theme.colors.primary : theme.colors.textMuted}
                        />
                        <Text style={[styles.navLabel, isActive && styles.activeNavLabel]}>
                            {item.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    navbar: {
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderTopColor: theme.colors.borderSubtle,
        borderTopWidth: 1,
        flexDirection: 'row',
        justifyContent: 'space-around',
        minHeight: 76,
        paddingHorizontal: theme.spacing.xxs,
        paddingTop: 7,
    },
    navItem: {
        alignItems: 'center',
        flex: 1,
        minHeight: 58,
        justifyContent: 'center',
    },
    navLabel: {
        color: theme.colors.textMuted,
        fontSize: theme.typography.tiny,
        fontWeight: theme.typography.weight.semiBold,
        marginTop: theme.spacing.xxs,
        textAlign: 'center',
    },
    activeNavLabel: {
        color: theme.colors.primary,
    },
});

