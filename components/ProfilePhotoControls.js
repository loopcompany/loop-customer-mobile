import React from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';

import { showToastOrAlert } from '@helpers/Common';

export default function ProfilePhotoControls({ uri, preview, onClose, onPick, onRemove }) {
  const { t } = useTranslation();

  const pick = async (fromCamera) => {
    try {
      if (Platform.OS !== 'web') {
        const permission = fromCamera
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          showToastOrAlert(t(fromCamera ? 'Camera access is required.' : 'Gallery access is required.'));
          return;
        }
      }
      const options = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], shape: 'oval', quality: 0.8 };
      const result = await (fromCamera
        ? ImagePicker.launchCameraAsync(options)
        : ImagePicker.launchImageLibraryAsync(options));
      if (!result.canceled && result.assets?.[0]) onPick(result.assets[0]);
    } catch (error) {
      showToastOrAlert(t('Error selecting image'));
    }
  };

  return (
    <>
      {onPick && (
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={() => pick(false)} style={styles.action}>
            <Text style={styles.actionText}>{t('Select image')}</Text>
          </Pressable>
          {Platform.OS !== 'web' && (
            <Pressable accessibilityRole="button" onPress={() => pick(true)} style={styles.action}>
              <Text style={styles.actionText}>{t('Camera')}</Text>
            </Pressable>
          )}
          {uri && (
            <Pressable accessibilityRole="button" onPress={onRemove} style={styles.action}>
              <Text style={styles.actionText}>{t('Delete')}</Text>
            </Pressable>
          )}
        </View>
      )}
      <Modal visible={preview && !!uri} animationType="fade" onRequestClose={onClose}>
        <SafeAreaView style={styles.viewer}>
          <Pressable accessibilityRole="button" onPress={onClose} style={[styles.action, styles.close]}>
            <Text style={styles.actionText}>{t('Close')}</Text>
          </Pressable>
          {uri && <Image source={{ uri }} resizeMode="contain" style={styles.photo} />}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
  action: { backgroundColor: '#0b527f', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  actionText: { color: '#fff', fontFamily: 'VazirLight' },
  viewer: { flex: 1, backgroundColor: '#10151e', padding: 12 },
  close: { alignSelf: 'flex-end' },
  photo: { flex: 1, width: '100%' },
});
