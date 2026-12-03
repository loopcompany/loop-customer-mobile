import React, { useState } from 'react';
import { Platform, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import axios from 'axios';
import { useTranslation } from 'react-i18next';

import Button from '@components/Button';
import { uri } from '@services/URL';

export default function OrganizationEditRequestForm({ token, onSaved, onCancel, ui }) {
  const { t } = useTranslation();
  const [letter, setLetter] = useState(null);
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const pickLetter = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        setLetter(result.assets[0]);
        setError(null);
      }
    } catch {
      setError(t('Error selecting file'));
    }
  };

  const submit = async () => {
    if (!letter || !description.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('description', description.trim());
      const type = letter.mimeType || 'application/octet-stream';
      if (Platform.OS === 'web') {
        form.append('letter', letter.file || await (await fetch(letter.uri)).blob(), letter.name);
      } else {
        form.append('letter', { uri: letter.uri, name: letter.name, type });
      }
      const { data } = await axios.post(`${uri}/organization/edit-requests`, form, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          ...(Platform.OS !== 'web' && { 'Content-Type': 'multipart/form-data' }),
        },
      });
      onSaved(data.data);
    } catch (failure) {
      setError(failure.response?.data?.message || t('Error communicating with server'));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ gap: 10, paddingVertical: 10 }}>
      <Text style={ui.title10}>{t('درخواست تغییر اطلاعات حساب کاربری')}</Text>
      <Text style={ui.text10}>{t('بارگذاری نامه‌ی رسمی با مهر و امضا الزامی است.')}</Text>
      <Button title={letter?.name || t('Select File')} onPress={pickLetter} disabled={sending} />
      <TextInput
        accessibilityLabel={t('Description')}
        placeholder={t('Description')}
        placeholderTextColor="#516279"
        style={[ui.textInput, ui.text10, ui.border10, { minHeight: 100, textAlignVertical: 'top' }]}
        multiline
        value={description}
        onChangeText={setDescription}
        maxLength={2000}
        editable={!sending}
      />
      {error && <Text style={ui.text10} accessibilityRole="alert">{error}</Text>}
      <Button title={t('Submit Request')} onPress={submit} disabled={!letter || !description.trim()} loading={sending} />
      <Button title={t('Cancel')} onPress={onCancel} disabled={sending} />
    </View>
  );
}
