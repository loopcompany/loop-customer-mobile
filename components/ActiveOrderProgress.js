import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import axios from 'axios';
import { uri } from '@services/URL';
import { subscribeRealtime } from '@services/realtime/events';

const milestones = [
  'بررسی اطلاعات',
  'قیمت‌گذاری اولیه و زمان‌بندی',
  'تخصیص تکنسین',
  'مراجعه و بررسی در محل',
  'In Progress',
  'پایان سفارش',
];

const orderStages = {
  review: 0,
  quoting: 1,
  assignment: 2,
  visit: 3,
  requote: 4,
  onsite_service: 4,
  transfer: 4,
  closed: 5,
};

const specificStage = {
  requote: 'قیمت‌گذاری مجدد',
  onsite_service: 'انجام خدمت در محل',
  transfer: 'ارجاع دستگاه به شرکت',
};

export default function ActiveOrderProgress({ navigation }) {
  const { t } = useTranslation();
  const token = useSelector((state) => state.auth.token);
  const [result, setResult] = useState(null);

  useFocusEffect(useCallback(() => {
    if (!token) return undefined;
    let request;

    const refresh = async () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const responses = await Promise.all([0, 1].map((status) =>
          axios.get(`${uri}/orders`, {
            params: { status, per_page: 1 },
            headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
            signal: controller.signal,
          })
        ));
        if (controller.signal.aborted) return;
        const latest = responses.flatMap(({ data }) => Array.isArray(data?.data) ? data.data : [])
          .filter((order) => order?.id && order.workflow_stage !== 'cancelled')
          .sort((left, right) => Number(right.id) - Number(left.id))[0];
        setResult({ token, order: latest });
      } catch {
        // Ordering and navigation remain available if the status request fails.
      }
    };

    refresh();
    const unsubscribe = subscribeRealtime(({ topics }) => {
      if (topics.includes('orders') || topics.includes('*')) refresh();
    });
    return () => {
      request?.abort();
      unsubscribe();
    };
  }, [token]));

  const order = result?.token === token ? result.order : null;
  if (!order) return null;

  const stage = order.workflow_stage;
  const currentStep = orderStages[stage] ?? (Number(order.status) === 1 ? 4 : 0);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => navigation.navigate('Details', { orderId: order.id })}
      style={styles.order}
    >
      <Text style={styles.title}>{t('Order Status')} · #{order.id}</Text>
      <View style={styles.milestones}>
        {milestones.map((label, index) => {
          const active = index === currentStep;
          return (
            <Text key={label} style={[styles.step, index < currentStep && styles.done, active && styles.active]}>
              {t(active ? specificStage[stage] || label : label)}
            </Text>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  order: { marginHorizontal: 14, marginBottom: 8, padding: 10, borderRadius: 12, backgroundColor: '#0d233d' },
  title: { color: '#fff', fontFamily: 'VazirBold', marginBottom: 6 },
  milestones: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  step: { paddingVertical: 3, paddingHorizontal: 6, color: '#e5eef8', backgroundColor: '#29445e', borderRadius: 6, fontFamily: 'VazirLight', fontSize: 11 },
  done: { color: '#d8ffeb', backgroundColor: '#12513d' },
  active: { color: '#15263a', backgroundColor: '#f5cb59' },
});
