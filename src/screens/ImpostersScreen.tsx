import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useGame, MIN_IMPOSTERS, getMaxChaosImposters } from '../context/GameContext';
import PlayerCounter from '../components/PlayerCounter';
import PrimaryButton from '../components/PrimaryButton';
import {
  colors,
  fontSizes,
  fontWeights,
  letterSpacing,
  radius,
  spacing,
} from '../constants/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Imposters'>;

export default function ImpostersScreen({ navigation }: Props) {
  const { state, setImposterCount, setChaosMode, setExtremeMode, setImposterHint } = useGame();
  const { imposterCount, playerCount, chaosMode, extremeMode, imposterHint } = state.settings;
  const maxChaosImposters = getMaxChaosImposters(playerCount);
  // Extreme Chaos is 0..everyone, normal Chaos is 1..50%.
  const rangeMin = extremeMode ? 0 : 1;
  const rangeMax = extremeMode ? playerCount : maxChaosImposters;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>IMPOSTERS</Text>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Ionicons name="close" size={26} color={colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.chaosCard}>
          <View style={styles.chaosRow}>
            <View style={styles.chaosIconWrap}>
              <Ionicons
                name="bulb"
                size={20}
                color={imposterHint ? colors.gold : colors.textSecondary}
              />
            </View>
            <View style={styles.chaosTextWrap}>
              <Text style={styles.chaosTitle}>IMPOSTER HINT</Text>
              <Text style={styles.chaosSubtitle}>Give imposters a related word</Text>
            </View>
            <Switch
              value={imposterHint}
              onValueChange={setImposterHint}
              trackColor={{ false: colors.cardBorder, true: colors.cardBorder }}
              thumbColor={imposterHint ? colors.gold : colors.textMuted}
              ios_backgroundColor={colors.cardBorder}
            />
          </View>
        </View>

        <View style={[styles.chaosCard, chaosMode && styles.chaosCardActive]}>
          <View style={styles.chaosRow}>
            <View style={[styles.chaosIconWrap, chaosMode && styles.chaosIconWrapActive]}>
              <Ionicons
                name="flame"
                size={20}
                color={chaosMode ? colors.danger : colors.textSecondary}
              />
            </View>
            <View style={styles.chaosTextWrap}>
              <Text style={styles.chaosTitle}>CHAOS MODE</Text>
              <Text style={styles.chaosSubtitle}>Randomize the imposter count</Text>
            </View>
            <Switch
              value={chaosMode}
              onValueChange={setChaosMode}
              trackColor={{ false: colors.cardBorder, true: colors.dangerBorder }}
              thumbColor={chaosMode ? colors.danger : colors.textMuted}
              ios_backgroundColor={colors.cardBorder}
            />
          </View>
        </View>

        {chaosMode ? (
          <>
            <View style={[styles.chaosCard, extremeMode && styles.chaosCardActive]}>
              <View style={styles.chaosRow}>
                <View style={[styles.chaosIconWrap, extremeMode && styles.chaosIconWrapActive]}>
                  <Ionicons
                    name="skull"
                    size={20}
                    color={extremeMode ? colors.danger : colors.textSecondary}
                  />
                </View>
                <View style={styles.chaosTextWrap}>
                  <Text style={styles.chaosTitle}>EXTREME MODE</Text>
                  <Text style={styles.chaosSubtitle}>Anywhere from 0 to everyone</Text>
                </View>
                <Switch
                  value={extremeMode}
                  onValueChange={setExtremeMode}
                  trackColor={{ false: colors.cardBorder, true: colors.dangerBorder }}
                  thumbColor={extremeMode ? colors.danger : colors.textMuted}
                  ios_backgroundColor={colors.cardBorder}
                />
              </View>
            </View>

            <View style={[styles.infoBox, styles.chaosInfoBox]}>
              <Text style={styles.infoText}>
                Each game will secretly pick between{' '}
                <Text style={styles.infoTextStrong}>{rangeMin} and {rangeMax}</Text> imposter
                {rangeMax !== 1 ? 's' : ''} out of {playerCount} players
                {extremeMode ? ' — it could be no one, or everyone' : ' (up to 50%)'}. Nobody knows the exact number of imposter until it's revealed at the end.
              </Text>
              {extremeMode ? null :
                <>
                  <Text style={styles.infoText}><Text style={styles.infoTextStrong}>Rules:</Text></Text>
                  <Text style={styles.infoText}>
                    - If the votes for <Text style={styles.infoTextStrong}>No Imposter</Text> and <Text style={styles.infoTextStrong}>Imposter Remaining</Text> are equal, discussion continues until one receives more votes.
                  </Text>
                  <Text style={styles.infoText}>
                    - When only <Text style={styles.infoTextStrong}>{playerCount - maxChaosImposters}</Text> players remain, no more players can be voted out. If any imposter is still among the remaining players at this point, the imposter wins.
                  </Text>
                </>}
            </View>
          </>
        ) : (
          <>
            <View style={styles.counterCard}>
              <PlayerCounter
                value={imposterCount}
                onIncrement={() => setImposterCount(imposterCount + 1)}
                onDecrement={() => setImposterCount(imposterCount - 1)}
                min={MIN_IMPOSTERS}
                max={playerCount}
              />
              <Text style={styles.helper}>
                out of {playerCount} player{playerCount === 1 ? '' : 's'}
              </Text>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                You can have between 1 and {playerCount} imposters. The imposter count automatically
                adjusts if you change the number of players.
              </Text>
            </View>
          </>
        )}

      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton label="Done" onPress={() => navigation.goBack()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.xxl,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: fontSizes.xl,
    fontWeight: fontWeights.heavy,
    letterSpacing: letterSpacing.wide,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  chaosCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  chaosCardActive: {
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
  },
  chaosRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chaosIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  chaosIconWrapActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
  },
  chaosTextWrap: {
    flex: 1,
  },
  chaosTitle: {
    color: colors.textPrimary,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    letterSpacing: letterSpacing.wide,
    marginBottom: 3,
  },
  chaosSubtitle: {
    color: colors.textSecondary,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
  },
  counterCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  helper: {
    color: colors.textMuted,
    fontSize: fontSizes.sm,
    marginTop: spacing.md,
  },
  infoBox: {
    flexDirection: 'column',
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    padding: spacing.lg,
    flex: 1,
  },
  chaosInfoBox: {
    backgroundColor: colors.dangerBg,
    flex: 0,
  },
  infoText: {
    color: colors.textSecondary,
    fontSize: fontSizes.sm,
    lineHeight: 19,
    marginLeft: spacing.sm,
    marginBottom: spacing.sm,
  },
  infoTextStrong: {
    color: colors.textPrimary,
    fontWeight: fontWeights.bold,
  },
  footer: {
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
});
