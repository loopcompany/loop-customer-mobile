import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import Button from '@components/Button';
import ScreenHeaders from '@components/ScreenHeaders';
import { useMenu } from '@contexts/MenuContext';
import pollAPI from '@services/PollApi';
import { createStyles } from '@styles/NewStyles';

export default function FeedbackSurveyScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const ui = useMemo(() => createStyles(i18n.language), [i18n.language]);
  const { footerSpace } = useMenu();
  const token = useSelector((state) => state.auth.token);
  const [accountResult, setAccountResult] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(null);
  const ready = !!token && accountResult?.token === token;
  const submitted = ready ? accountResult.feedback : null;

  useEffect(() => {
    if (!token) return;
    let active = true;
    setAccountResult(null);
    setFeedback('');
    setError(null);
    const load = async () => {
      try {
        const { data } = await pollAPI.canParticipate();
        const result = data?.can_participate ? null : (await pollAPI.getMyPoll()).data;
        if (active) {
          setAccountResult({ token, feedback: result });
        }
      } catch {
        if (active) setError('Error communicating with server');
      }
    };
    load();
    return () => { active = false; };
  }, [token, retry]);

  const submit = useCallback(async () => {
    if (!token || !feedback.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await pollAPI.submitPoll({ text_only: true, description: feedback.trim() });
      setAccountResult({ token, feedback: result.data });
    } catch (failure) {
      setError(failure.response?.data?.message || 'Error submitting survey');
    } finally {
      setSubmitting(false);
    }
  }, [token, feedback, submitting]);

  return (
    <SafeAreaView style={ui.container} edges={{ top: 'off', bottom: 'off' }}>
      <ScreenHeaders title={t('Feedback and Suggestions')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: 20 + footerSpace }]}
        >
          {!token ? (
            <Button title={t('Login to account')} onPress={() => navigation.navigate('LoginScreen')} />
          ) : !ready ? (
            error ? (
              <>
                <Text style={ui.text10} accessibilityRole="alert">{t(error)}</Text>
                <Button title={t('Try again')} onPress={() => setRetry((count) => count + 1)} />
              </>
            ) : <ActivityIndicator size="large" />
          ) : submitted ? (
            <>
              <Text style={ui.title10}>{t('You have already participated in the survey')}</Text>
              {!!submitted.description && <Text style={ui.text10}>{submitted.description}</Text>}
            </>
          ) : (
            <>
              <Text style={ui.title10}>{t('Your opinion:')}</Text>
              <TextInput
                multiline
                accessibilityLabel={t('Your opinion:')}
                style={[ui.textInput, ui.text10, ui.border10, styles.input]}
                maxLength={1000}
                value={feedback}
                onChangeText={setFeedback}
                editable={!submitting}
              />
              {error && <Text style={ui.text10} accessibilityRole="alert">{t(error)}</Text>}
              <Button
                title={submitting ? t('Submitting...') : t('Submit Survey')}
                onPress={submit}
                disabled={submitting || !feedback.trim()}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 18, gap: 12 },
  input: { minHeight: 140, textAlignVertical: 'top', paddingVertical: 10 },
});
