import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TouchableOpacity, Modal, ScrollView, ActivityIndicator, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { uri } from '@services/URL';
import { showAlert, langIsRTL } from '@helpers/Common';
import NewStyles from '@styles/NewStyles';
import { createStyles } from '@styles/NewStyles';
import { themeColor10, themeColor3, themeColor4 } from '@theme/Color';

/**
 * LocationPicker Component
 * A reusable component for selecting Province, City, and Region
 * 
 * Props:
 * - selectedProvince: {id, title} - Currently selected province
 * - selectedCity: {id, title} - Currently selected city
 * - selectedRegion: {id, title} - Currently selected region
 * - onProvinceChange: (province) => void - Callback when province changes
 * - onCityChange: (city) => void - Callback when city changes
 * - onRegionChange: (region) => void - Callback when region changes
 * - errors: {province, city, region} - Error messages for each field
 * - required: boolean - Whether fields are required (shows *)
 */
const LocationPicker = ({
  selectedProvince,
  selectedCity,
  selectedRegion,
  onProvinceChange,
  onCityChange,
  onRegionChange,
  errors = {},
  required = true,
  style = {}
}) => {
  const { t, i18n } = useTranslation();
  const isRTL = langIsRTL(i18n.language);
  const NewStyles = useMemo(
    () => createStyles(i18n.language),
    [i18n.language]
  ); 
  // const styles = useMemo(()=> createLocalStyles(NewStyles), [NewStyles]);
  const [provinces, setProvinces] = useState([]);
  const [cityResult, setCityResult] = useState(null);
  const [regionResult, setRegionResult] = useState(null);
  const provinceId = selectedProvince?.id;
  const cityId = selectedCity?.id;
  const cities = cityResult?.parentId === provinceId ? cityResult?.items || [] : [];
  const regions = regionResult?.parentId === cityId ? regionResult?.items || [] : [];
  const loadingCities = !!provinceId && cityResult?.parentId !== provinceId;
  const loadingRegions = !!cityId && regionResult?.parentId !== cityId;

  const [showProvinceModal, setShowProvinceModal] = useState(false);
  const [showCityModal, setShowCityModal] = useState(false);
  const [showRegionModal, setShowRegionModal] = useState(false);

  const [loadingProvinces, setLoadingProvinces] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');

  // Load provinces on mount
  useEffect(() => {
    fetchProvinces();
  }, []);

  // Auto-select Tehran province if none selected yet so cities/regions load immediately
  useEffect(() => {
    if (!selectedProvince?.id && provinces.length > 0 && onProvinceChange) {
      const tehran = provinces.find((p) => String(p.title || '').includes('تهران')) || provinces[0];
      if (tehran) onProvinceChange(tehran);
    }
  }, [provinces, selectedProvince?.id]);

  // Each response belongs to its parent selection. Ignore requests superseded by a new choice.
  useEffect(() => {
    if (!provinceId) {
      setCityResult(null);
      return;
    }
    const controller = new AbortController();
    loadOptions(`provinces/${provinceId}/cities`, 'cities', provinceId, controller, setCityResult);
    return () => controller.abort();
  }, [provinceId]);

  useEffect(() => {
    if (selectedCity?.id || !cities.length || !onCityChange) return;
    const defaultCity = cities.find((city) => city.title === 'تهران') || cities[0];
    onCityChange(defaultCity);
  }, [cities, selectedCity?.id, onCityChange]);

  useEffect(() => {
    if (!cityId) {
      setRegionResult(null);
      return;
    }
    const controller = new AbortController();
    loadOptions(`cities/${cityId}/regions`, 'regions', cityId, controller, setRegionResult);
    return () => controller.abort();
  }, [cityId]);

  // Fetch all provinces
  const fetchProvinces = async () => {
    setLoadingProvinces(true);
    try {
      const token = await AsyncStorage.getItem('userToken');
      const headers = {
        'Accept': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await axios.get(`${uri}/locations/provinces`, { headers });
      if (response.data.success) {
        setProvinces(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching provinces:', error);
      if (Platform.OS === 'web') {
        window.alert(t('Error fetching province list'));
      } else {
        showAlert(t('Error'), t('Error fetching province list'));
      }
    } finally {
      setLoadingProvinces(false);
    }
  };

  const loadOptions = async (path, key, parentId, controller, setResult) => {
    const { signal } = controller;
    let items = [];
    try {
      const token = await AsyncStorage.getItem('userToken');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const { data } = await axios.get(`${uri}/locations/${path}`, { headers, signal });
      if (data.success && Array.isArray(data.data?.[key])) {
        items = data.data[key];
      }
    } catch (error) {
      if (!signal.aborted) console.error(`Error fetching ${key}:`, error);
    }
    if (!signal.aborted) setResult({ parentId, items });
  };

  // Handle province selection
  const handleProvinceSelect = (province) => {
    if (province.id !== provinceId) {
      onProvinceChange(province);
      onCityChange(null);
      onRegionChange(null);
    }
    setShowProvinceModal(false);
    setSearchQuery('');
  };

  // Handle city selection
  const handleCitySelect = (city) => {
    if (city.id !== cityId) {
      onCityChange(city);
      onRegionChange(null);
    }
    setShowCityModal(false);
    setSearchQuery('');
  };

  // Handle region selection
  const handleRegionSelect = (region) => {
    onRegionChange(region);
    setShowRegionModal(false);
    setSearchQuery('');
  };

  // Filter items based on search query
  const filterItems = (items) => {
    if (!searchQuery) return items;
    return items.filter(item =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  // Render picker button
  const renderPickerButton = (label, selectedItem, onPress, error, disabled = false) => (
    <View style={[{ marginBottom: 8 }, style]}>
      <TouchableOpacity
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        style={[{
          backgroundColor: disabled ? '#e0e0e0' : themeColor4.bgColor(0.7),
          borderRadius: 8,
          paddingVertical: 12,
          paddingHorizontal: 12,
          opacity: disabled ? 0.6 : 1
        }, NewStyles.rowWrapper]}
      >
        <Text style={[NewStyles.text, {
          fontSize: 14,
          color: selectedItem ? themeColor10.bgColor(1) : themeColor10.bgColor(0.6),
          textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr',
          flex: 1
        }]}>
          {selectedItem ? selectedItem.title : `${label}${required ? ' *' : ''}`}
        </Text>
        <Ionicons name="chevron-down" size={20} color={themeColor10.bgColor(0.6)} />
      </TouchableOpacity>
      {error && (
        <Text style={[NewStyles.text6, {
          fontSize: 12,
          marginTop: 4,
          textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr'
        }]}>
          {error}
        </Text>
      )}
    </View>
  );

  // Render selection modal
  const renderModal = (visible, onClose, items, onSelect, loading, title) => (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end'
      }}>
        <View style={{
          backgroundColor: '#fff',
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          maxHeight: '70%',
          paddingBottom: Platform.OS === 'ios' ? 20 : 0
        }}>
          {/* Header */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 16,
            borderBottomWidth: 1,
            borderBottomColor: '#e0e0e0'
          }}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
            <Text style={{
              fontSize: 16,
              fontFamily: 'VazirBold',
              color: '#333',
              textAlign: 'center',
              flex: 1
            }}>
              {title}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          {/* Search box */}
          <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('Search...')}
              style={{
                backgroundColor: '#f5f5f5',
                borderRadius: 8,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderWidth: 1,
                borderColor: '#ccc',
                fontSize: 14,
                ...NewStyles.text10,

              }}
              placeholderTextColor={themeColor3.bgColor(1)}
            />
          </View>

          {/* List */}
          {loading ? (
            <View style={{ padding: 40, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#1976d2" />
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 400 }}>
              {filterItems(items).length === 0 ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={[NewStyles.text, {
                    fontSize: 14,
                    color: '#999',
                    textAlign: 'center'
                  }]}>
                    {t('No results found.')}
                  </Text>
                </View>
              ) : (
                filterItems(items).map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => onSelect(item)}
                    style={{
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      borderBottomWidth: 1,
                      borderBottomColor: '#f0f0f0'
                    }}
                  >
                    <Text style={[NewStyles.text, {
                      fontSize: 14,
                      color: '#333',
                      textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr'
                    }]}>
                      {item.title}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );

  return (
    <View>
      {/* Province Picker */}
      {renderPickerButton(
        t('Province'),
        selectedProvince,
        () => setShowProvinceModal(true),
        errors.province
      )}
      {renderModal(
        showProvinceModal,
        () => { setShowProvinceModal(false); setSearchQuery(''); },
        provinces,
        handleProvinceSelect,
        loadingProvinces,
        t('Select province')
      )}

      {/* City Picker */}
      {renderPickerButton(
        t('City'),
        selectedCity,
        () => setShowCityModal(true),
        errors.city,
        !selectedProvince
      )}
      {renderModal(
        showCityModal,
        () => { setShowCityModal(false); setSearchQuery(''); },
        cities,
        handleCitySelect,
        loadingCities,
        t('Select city')
      )}

      {/* Region Picker */}
      {renderPickerButton(
        t('Region'),
        selectedRegion,
        () => setShowRegionModal(true),
        errors.region,
        !selectedCity
      )}
      {renderModal(
        showRegionModal,
        () => { setShowRegionModal(false); setSearchQuery(''); },
        regions,
        handleRegionSelect,
        loadingRegions,
        t('Select region')
      )}
    </View>
  );
};

export default LocationPicker;

