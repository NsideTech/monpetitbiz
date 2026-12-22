import {useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ACTIVITY_TYPES,
  ActivityType,
} from '../constants/activity-types';
import {PrimaryButton} from './PrimaryButton';
import {theme} from '../theme';

type ActivityTypePickerProps = {
  value: ActivityType | null;
  onChange: (value: ActivityType) => void;
  placeholder?: string;
};

export const ActivityTypePicker = ({
  value,
  onChange,
  placeholder = 'Sélectionner un secteur',
}: ActivityTypePickerProps) => {
  const [visible, setVisible] = useState(false);

  const selected = ACTIVITY_TYPES.find(type => type.value === value);

  return (
    <>
      <Pressable
        style={styles.trigger}
        onPress={() => setVisible(true)}
        accessibilityRole="button"
        accessibilityLabel="Secteur d'activité">
        <View style={styles.triggerContent}>
          <Text
            style={[
              styles.triggerText,
              !selected && styles.triggerPlaceholder,
            ]}>
            {selected ? selected.label : placeholder}
          </Text>
          {selected && (
            <Text style={styles.triggerHint} numberOfLines={1}>
              {selected.hint}
            </Text>
          )}
        </View>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}>
        <Pressable
          style={styles.overlay}
          onPress={() => setVisible(false)}>
          <Pressable style={styles.sheet} onPress={e => e.stopPropagation()}>
            <View style={styles.handle} />
            <Text style={styles.title}>Secteur d'activité</Text>
            <ScrollView
              style={styles.list}
              keyboardShouldPersistTaps="handled">
              {ACTIVITY_TYPES.map(option => {
                const isSelected = value === option.value;
                return (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.option,
                      isSelected && styles.optionSelected,
                    ]}
                    onPress={() => {
                      onChange(option.value);
                      setVisible(false);
                    }}>
                    <Text
                      style={[
                        styles.optionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}>
                      {option.label}
                    </Text>
                    <Text
                      style={[
                        styles.optionHint,
                        isSelected && styles.optionHintSelected,
                      ]}>
                      {option.hint}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <PrimaryButton
              label="Fermer"
              variant="outline"
              onPress={() => setVisible(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.bgCard,
    borderRadius: theme.radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: theme.spacing.sm,
  },
  triggerContent: {
    flex: 1,
    gap: 2,
  },
  triggerText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text,
  },
  triggerPlaceholder: {
    fontWeight: '400',
    color: theme.colors.textMuted,
  },
  triggerHint: {
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  chevron: {
    fontSize: 16,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: theme.colors.overlay,
  },
  sheet: {
    backgroundColor: theme.colors.bgCard,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
    maxHeight: '70%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.border,
    marginBottom: theme.spacing.md,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  list: {
    marginBottom: theme.spacing.md,
  },
  option: {
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.radii.md,
    padding: 14,
    marginBottom: theme.spacing.sm,
    gap: 4,
  },
  optionSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.chipBgActive,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
  },
  optionLabelSelected: {
    color: theme.colors.primary,
  },
  optionHint: {
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  optionHintSelected: {
    color: theme.colors.text,
  },
});
