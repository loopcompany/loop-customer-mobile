import React, { useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import axios from 'axios';
import LocationPicker from '../LocationPicker';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'fa' } }),
}));

function AddressLocation() {
  const [province, setProvince] = useState(null);
  const [city, setCity] = useState(null);
  const [region, setRegion] = useState(null);
  return (
    <LocationPicker
      selectedProvince={province}
      selectedCity={city}
      selectedRegion={region}
      onProvinceChange={setProvince}
      onCityChange={setCity}
      onRegionChange={setRegion}
    />
  );
}

function response(data) {
  return { data: { success: true, data } };
}

test('changing province clears the old city and ignores a late response from an earlier province', async () => {
  let finishAlborz;
  axios.get.mockImplementation((url) => {
    if (url.endsWith('/provinces')) {
      return Promise.resolve(response([
        { id: 1, title: 'تهران' },
        { id: 2, title: 'البرز' },
        { id: 3, title: 'گیلان' },
      ]));
    }
    if (url.endsWith('/1/cities')) {
      return Promise.resolve(response({ cities: [{ id: 11, title: 'شهر تهران' }] }));
    }
    if (url.endsWith('/2/cities')) {
      return new Promise((resolve) => { finishAlborz = resolve; });
    }
    if (url.endsWith('/3/cities')) {
      return Promise.resolve(response({ cities: [{ id: 33, title: 'رشت' }] }));
    }
    return Promise.resolve(response({ regions: [] }));
  });

  let tree;
  await act(async () => { tree = renderer.create(<AddressLocation />); });
  const button = (label) => tree.root.findAllByType(TouchableOpacity)
    .find((element) => element.props.accessibilityLabel === label);
  const titles = (node) => node.findAllByType(Text).map((text) => text.props.children);
  const selectProvince = async (label) => {
    await act(async () => button('Province').props.onPress());
    const option = tree.root.findAllByType(TouchableOpacity)
      .find((element) => titles(element).includes(label) && !element.props.accessibilityLabel);
    await act(async () => option.props.onPress());
  };

  expect(titles(button('City'))).toContain('شهر تهران');
  await selectProvince('البرز');
  expect(titles(button('Province'))).toContain('البرز');
  expect(titles(button('City'))).not.toContain('شهر تهران');
  await selectProvince('گیلان');
  expect(titles(button('City'))).toContain('رشت');
  await act(async () => finishAlborz(response({ cities: [{ id: 22, title: 'کرج' }] })));
  expect(titles(button('City'))).toContain('رشت');
  expect(axios.get.mock.calls.some(([url]) => url.endsWith('/22/regions'))).toBe(false);
  await act(async () => tree.unmount());
});
