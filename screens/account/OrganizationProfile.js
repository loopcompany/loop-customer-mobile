import OrganizationEditRequestForm from '@components/OrganizationEditRequestForm';
import Button from '@components/Button';
import useProfileRelogin from '@hooks/useProfileRelogin';
import AddressBuildingFields from '@components/AddressBuildingFields';
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ProfilePhotoControls from '@components/ProfilePhotoControls';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { createStyles } from '@styles/NewStyles';
import { themeColor1, themeColor11, themeColor4, themeColor6, themeColor7 } from '@theme/Color';
import ScreenHeaders from '@components/ScreenHeaders';
import CustomStatusBar from '@components/CustomStatusBar';
import DatePickerModal from '@components/DatePickerModal';
import { langIsRTL, showAlert } from '@helpers/Common';

import useLogout from '@hooks/useLogout';
import { imageUri, uri } from '@services/URL';
import NewStyles from '@styles/NewStyles';
import { useSelector } from 'react-redux';
// Backend تاریخ شمسی می‌خواد، نیازی به تبدیل نیست
// import { jalaliToGregorian } from '@helpers/Common';

const OrganizationProfile = () => {
  const navigation = useNavigation();
  const { logoutWithConfirmation, isLoggingOut } = useLogout();
  const profileRelogin=useProfileRelogin('organization');
  const { t, i18n } = useTranslation();
  const isRTL = langIsRTL(i18n.language);
  const NewStyles = useMemo(
    () => createStyles(i18n.language),
    [i18n.language]
  );
  const styles = useMemo(() => createLocalStyles(NewStyles, isRTL), [NewStyles, isRTL]);
  // Form states - مطابق با فیلدهای ثبت‌نام
  const [profileImage, setProfileImage] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(false);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [organizationName, setOrganizationName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [editRequest, setEditRequest] = useState(null);
  const [showEditRequest, setShowEditRequest] = useState(false);
  const [organizationNationalId, setOrganizationNationalId] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [economicCode, setEconomicCode] = useState('');
  const [savedMainData, setSavedMainData] = useState(null);

  const [agentName, setAgentName] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [history, setHistory] = useState('');

  const [familyName, setFamilyName] = useState('');
  const [nationalCode, setNationalCode] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [organizationPhoneNumber, setOrganizationPhoneNumber] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [organizationEmail, setOrganizationEmail] = useState('');
  const [city, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [organizationAddress, setOrganizationAddress] = useState('');
  const [building, setBuilding] = useState({work_number:'',work_unit:'',work_floor:''});
  const [organizationPostalCode, setOrganizationPostalCode] = useState('');
  const token = useSelector(state => state.auth?.token)
  // Password change states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // UI states
  const [loading, setLoading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [errors, setErrors] = useState({});
  const [datePickerModal, setDatePickerModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const canEditLockedField = (field) => isEditing && editRequest?.status === 'approved'
    && (savedMainData?.unlocked_fields ?? savedMainData?.locked_fields ?? []).includes(field);

  useEffect(() => {
    const controller = new AbortController();
    loadOrganizationProfile(controller.signal);
    return () => controller.abort();
  }, [token]);

  // بارگذاری اطلاعات پروفایل
  const loadOrganizationProfile = async (signal) => {
    try {
      setLoadingProfile(true);

      if (!token) {
        showAlert(t('Error'), t('Please log in first.'));
        navigation.navigate('Login');
        return;
      }


      const response = await axios.get(`${uri}/organization/profile`, {
        signal,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        }
      });


      if (signal?.aborted) return;
      if (response.data?.status !== 'success' || !response.data.data) {
        showAlert(t('Error'), t('Error communicating with server'));
        return;
      }
      if (await profileRelogin(response.data) || signal?.aborted) return;
      const data = response.data.data;
      setRemoveProfileImage(false);
      setEditRequest(data.edit_request);
      setSavedMainData(data);
      setOrganizationNationalId(String(data.melicode ?? ''));
      setRegistrationNumber(String(data.registration_number ?? ''));
      setEconomicCode(String(data.economic_code ?? ''));
      setOrganizationName(data.organization_name || '');
      setBusinessName(data.business_name || '');
      setAgentName(data.agent_name || '');
      setAgentPhone(data.agent_phone || '');
      setHistory(data.history || '');
      setFamilyName(data.manager_full_name || '');
      setNationalCode(data.manager_national_code || '');

      setOrganizationPhoneNumber(data.organization_phone || '');
      setBirthDate(data.manager_birthdate || '');
      setOrganizationEmail(data.organization_email || '');
      setCity(data.city || '');
      setRegion(String(data.region ?? ''));
      setOrganizationAddress(data.organization_address || '');
      setBuilding({work_number:data.work_number??'',work_unit:data.work_unit??'',work_floor:data.work_floor??''});
      setOrganizationPostalCode(data.postal_code || '');

      const imagePath = typeof data.profile_image === 'string' ? data.profile_image : '';
      const imageUrl = imagePath.startsWith('http') ? imagePath : `${imageUri}/${imagePath}`;
      setProfileImage(imagePath ? { uri: imageUrl, uploaded: true } : null);

      let managerMobile = String(data.manager_mobile ?? '');
      if (!managerMobile) {
        // A legacy cache is optional once the server profile has loaded.
        try {
          const cached = JSON.parse(await AsyncStorage.getItem('organizationData'));
          managerMobile = String(cached?.manager_mobile ?? '');
        } catch {
          // An unreadable cache does not invalidate the profile.
        }
      }
      if (!signal?.aborted) setMobileNumber(managerMobile);
    } catch {
      if (!signal?.aborted) showAlert(t('Error'), t('Error communicating with server'));
    } finally {
      if (!signal?.aborted) setLoadingProfile(false);
    }
  };

  // به‌روزرسانی پروفایل
  const handleUpdateProfile = async () => {
    try {
      setLoading(true);
      setErrors({});

      const token = await AsyncStorage.getItem('userToken');
      if (!token) {
        showAlert(t('Error'), t('Please log in first.'));
        return;
      }

      const fields = {
        agent_name: agentName,
        agent_phone: agentPhone,
        history,
        organization_email: organizationEmail,
        organization_phone: organizationPhoneNumber,
        organization_address: organizationAddress,
        city,
        region,
        postal_code: organizationPostalCode,
        ...building,
      };
      const lockedFields = {
        organization_name: organizationName,
        business_name: businessName,
        manager_full_name: familyName,
        manager_national_code: nationalCode,
        manager_mobile: mobileNumber,
        manager_birthdate: birthDate,
        melicode: organizationNationalId,
        registration_number: registrationNumber,
        economic_code: economicCode,
      };
      const unlockedEntries = Object.entries(lockedFields).filter(([key]) => canEditLockedField(key));
      const payload = Object.fromEntries([...Object.entries(fields), ...unlockedEntries]
        .filter(([key, value]) => String(value ?? '') !== String(savedMainData?.[key] ?? '')));

      let requestData = payload;
      const requestHeaders = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
      if (profileImage?.uri && !profileImage.uploaded) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => formData.append(key, String(value ?? '')));
        const fileName = profileImage.fileName || 'profile.jpg';
        if (Platform.OS === 'web') {
          formData.append('profile_image', profileImage.file || await (await fetch(profileImage.uri)).blob(), fileName);
        } else {
          formData.append('profile_image', {
            uri: profileImage.uri,
            name: fileName,
            type: profileImage.mimeType || 'image/jpeg',
          });
          requestHeaders['Content-Type'] = 'multipart/form-data';
        }
        requestData = formData;
      } else if (removeProfileImage) {
        requestData = { ...payload, remove_profile_image: true };
      }

      // همیشه از POST استفاده کن
      const response = await axios.post(
        `${uri}/organization/update-profile`,
        requestData,
        {
          headers: requestHeaders,
          timeout: 30000,
        }
      );


      if (response.data.status === 'success') {
        if(await profileRelogin(response.data)) return;
        const responseData = response.data.data;


        // بررسی تصویر در پاسخ
        if (responseData?.profile_image) {

          const isFullUrl = responseData.profile_image.startsWith('http');
          const newImageUrl = isFullUrl ? responseData.profile_image : `${uri}/storage/${responseData.profile_image}`;

          setProfileImage({ uri: newImageUrl, uploaded: true });
        }

        showAlert(t('Success'), t('Profile updated successfully.'));
        setIsEditing(false);
        // بارگذاری مجدد اطلاعات
        await loadOrganizationProfile();
      }
    } catch (error) {
      // چک کردن خطاهای مختلف
      if (error.response?.status === 405) {
        const errorMessage = error.response?.data?.message || '';
        const method = errorMessage.includes('POST') ? 'POST' : 'PUT';

        showAlert(
          t('⚠️ Update is not enabled yet'),
          t('Unfortunately, the backend has not enabled organizational profile editing yet.\n\n📋 Current status:\n✅ View profile: enabled\n❌ Edit profile: disabled\n\n🔧 Required backend endpoint:\n• POST /api/organization/profile (with _method=PUT)\n• or PUT /api/organization/profile\n\n📞 Please coordinate with the backend team to enable this endpoint.'),
          [{
            text: t('Got it'),
            onPress: () => {
              setIsEditing(false);
              loadOrganizationProfile();
            }
          }]
        );
      } else if (error.response?.status === 422 && error.response?.data?.errors) {
        // نمایش خطاهای validation
        const errors = error.response.data.errors;
        const errorList = Object.keys(errors).map(key => `• ${errors[key].join('\n• ')}`).join('\n');
        showAlert(t('Validation error'), errorList);
      } else if (error.response?.status === 404) {
        showAlert(t('Error'), t('Organization information not found.'));
      } else if (error.response?.status === 401 || error.response?.status === 403) {
        showAlert(t('Error'), t('Unauthorized access. Please login.'));
      } else {
        const errorMessage = error.response?.data?.message || t('Error updating profile');
        showAlert(t('Error'), errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  // تغییر رمز عبور
  const handleChangePassword = async () => {
    try {
      // اعتبارسنجی
      const newErrors = {};

      if (!currentPassword) {
        newErrors.currentPassword = t('Current password is required');
      }

      if (!newPassword) {
        newErrors.newPassword = t('New password is required');
      } else if (newPassword.length < 8) {
        newErrors.newPassword = t('New password must be at least 8 characters');
      }

      if (newPassword !== confirmPassword) {
        newErrors.confirmPassword = t('Password and repeat password do not match.');
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      setLoading(true);


      if (!token) {
        showAlert(t('Error'), t('Please log in first.'));
        setLoading(false);
        return;
      }


      const response = await axios.patch(
        `${uri}/profile/password`,
        {
          current_password: currentPassword,
          password: newPassword
        },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          }
        }
      );


      if (response.data.success) {
        showAlert(t('Success'), response.data.message || t('Password changed successfully.'));
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setErrors({});
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || t('Error changing password');
      showAlert(t('Error'), errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (loadingProfile) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#d1e9ff' }}>
        <CustomStatusBar />
        <ActivityIndicator size="large" color={themeColor1.bgColor(1)} />
        <Text style={{ marginTop: 10, fontFamily: 'VazirLight', fontSize: 14 }}>{t('Loading...')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#d1e9ff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <CustomStatusBar />
      <ScreenHeaders
        title={t('Organization profile')}
      />

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 40, paddingTop: 10 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header با دکمه ویرایش */}
        <View style={styles.headerContainer}>
          <View style={[styles.headerInfo, {alignItems: langIsRTL(i18n.language) ? 'flex-end' : 'flex-start'}]}>
            <Text style={styles.headerTitle}>{t('Organization information')}</Text>
            {
              editRequest &&
              <View style={[{ backgroundColor: themeColor4.bgColor(1) }, NewStyles.border100]}>
                <View style={[{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: editRequest.status === 'pending' ? themeColor11.bgColor(0.1) : editRequest.status === 'approved' ? themeColor7.bgColor(0.1) : themeColor6.bgColor(0.1) }, NewStyles.border100]}>
                  <Text style={[editRequest.status === 'pending' ? NewStyles.text11 : editRequest.status === 'approved' ? NewStyles.text7 : NewStyles.text6]}>{editRequest.status === 'pending' ? t("Awaiting review of changes") : t(editRequest.status_label)}</Text>
                </View>
              </View>
            }
          </View>
          <TouchableOpacity
            onPress={() => {
              if (isEditing) {
                setIsEditing(false);
                loadOrganizationProfile();
              } else {
                setIsEditing(true);
              }
            }}
            style={styles.editButton}
          >
            <Ionicons
              name={isEditing ? "checkmark-circle" : "create-outline"}
              size={24}
              color={themeColor1.bgColor(1)}
            />
            <Text style={styles.editButtonText}>
              {isEditing ? t('Cancel') : t('Edit')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.formContainer}>
          {showEditRequest ? (
            <OrganizationEditRequestForm
              token={token}
              ui={NewStyles}
              onCancel={() => setShowEditRequest(false)}
              onSaved={(request) => {
                setEditRequest(request);
                setShowEditRequest(false);
              }}
            />
          ) : !['pending', 'approved'].includes(editRequest?.status) && (
            <Button title={t('Edit request')} onPress={() => setShowEditRequest(true)} />
          )}


          {/* تصویر پروفایل */}
          <TouchableOpacity
            onPress={() => setPhotoPreview(true)}
            disabled={!profileImage}
            style={styles.imageContainer}
          >
            {profileImage ? (
              <Image
                source={{ uri: profileImage.uri }}
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.placeholderImage}>
                <Text style={{ fontSize: 40 }}>🏢</Text>
              </View>
            )}
          </TouchableOpacity>
          <ProfilePhotoControls
            uri={profileImage?.uri}
            preview={photoPreview}
            onClose={() => setPhotoPreview(false)}
            onPick={isEditing ? (asset) => {
              setProfileImage(asset);
              setRemoveProfileImage(false);
            } : undefined}
            onRemove={() => {
              setProfileImage(null);
              setRemoveProfileImage(true);
            }}
          />

          {/* نام سازمان */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Organization name *')}</Text>
            <TextInput
              value={organizationName}
              onChangeText={setOrganizationName}
              editable={canEditLockedField('organization_name')}
              style={[styles.input, !canEditLockedField('organization_name') && styles.inputDisabled]}
            />
          </View>
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Business name')}</Text>
            <TextInput
              value={businessName}
              onChangeText={setBusinessName}
              editable={canEditLockedField('business_name')}
              style={[styles.input, !canEditLockedField('business_name') && styles.inputDisabled]}
            />
          </View>

          {[
            ['melicode', 'Organization national ID', organizationNationalId, setOrganizationNationalId],
            ['registration_number', 'Registration number', registrationNumber, setRegistrationNumber],
            ['economic_code', 'Economic code', economicCode, setEconomicCode],
          ].map(([field, label, value, setter]) => (
            <View style={styles.fieldContainer} key={field}>
              <Text style={styles.label}>{t(label)}</Text>
              <TextInput
                value={value}
                onChangeText={setter}
                editable={canEditLockedField(field)}
                style={[styles.input, !canEditLockedField(field) && styles.inputDisabled]}
              />
            </View>
          ))}

          {/* نام مدیر */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Manager full name *')}</Text>
            <TextInput
              value={familyName}
              onChangeText={setFamilyName}
              editable={canEditLockedField('manager_full_name')}
              style={[styles.input, !canEditLockedField('manager_full_name') && styles.inputDisabled]}
            />
          </View>

          {/* کد ملی - غیرقابل ویرایش */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Manager national ID')}</Text>
            <TextInput
              value={nationalCode}
              onChangeText={setNationalCode}
              editable={canEditLockedField('manager_national_code')}
              style={[styles.input, !canEditLockedField('manager_national_code') && styles.inputDisabled]}
            />
          </View>

          {/* شماره موبایل - غیرقابل ویرایش */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Manager mobile number')}</Text>
            <TextInput
              value={mobileNumber}
              onChangeText={setMobileNumber}
              editable={canEditLockedField('manager_mobile')}
              style={[styles.input, !canEditLockedField('manager_mobile') && styles.inputDisabled]}
            />
          </View>

          {/* تاریخ تولد */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Manager date of birth')}</Text>
            <TouchableOpacity
              onPress={canEditLockedField('manager_birthdate') ? () => setDatePickerModal(true) : null}
              disabled={!canEditLockedField('manager_birthdate')}
              style={[styles.input, !canEditLockedField('manager_birthdate') && styles.inputDisabled]}
            >
              <Text style={[styles.dateText, !birthDate && styles.placeholderText]}>
                {birthDate || t('Select Date')}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t("Name of the CEO's representative")}</Text>
            <TextInput
              value={agentName}
              onChangeText={setAgentName}
              editable={isEditing}
              style={[styles.input, !isEditing && styles.inputDisabled]}
            />
          </View>
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t("CEO Representative Phone")}</Text>
            <TextInput
              value={agentPhone}
              onChangeText={setAgentPhone}
              editable={isEditing}
              keyboardType={'phone-pad'}
              maxLength={11}
              style={[styles.input, !isEditing && styles.inputDisabled]}
            />
          </View>
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t("Records")}</Text>
            <TextInput
              value={history}
              onChangeText={setHistory}
              editable={isEditing}
              style={[styles.input, !isEditing && styles.inputDisabled]}
            />
          </View>

          {/* ایمیل سازمان */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Organization email *')}</Text>
            <TextInput
              value={organizationEmail}
              onChangeText={setOrganizationEmail}
              editable={isEditing}
              keyboardType="email-address"
              autoCapitalize="none"
              style={[styles.input, !isEditing && styles.inputDisabled]}
            />
          </View>

          {/* تلفن ثابت سازمان */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Organization landline *')}</Text>
            <View style={[NewStyles.row, { gap: 10 }]}>
              <TextInput
                value={organizationPhoneNumber}
                onChangeText={setOrganizationPhoneNumber}
                editable={isEditing}
                keyboardType="phone-pad"
                style={[styles.input, { flex: 1 }, !isEditing && styles.inputDisabled]}
              />
              <TextInput style={[NewStyles.text10, styles.prefixInput,]} value="021" editable={false} />
            </View>
          </View>

          {/*منطقه */}
          <View style={styles.rowContainer}>

            <View style={styles.halfField}>
              <Text style={styles.label}>{t('Region *')}</Text>
              <TextInput
                value={region}
                onChangeText={setRegion}
                editable={isEditing}
                keyboardType='number-pad'
                style={[styles.input, !isEditing && styles.inputDisabled]}
              />
            </View>
          </View>

          {/* آدرس سازمان */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Organization address *')}</Text>
            <TextInput
              value={organizationAddress}
              onChangeText={setOrganizationAddress}
              editable={isEditing}
              multiline
              numberOfLines={3}
              style={[styles.input, styles.textArea, !isEditing && styles.inputDisabled]}
            />
            <AddressBuildingFields kind="work" editable={isEditing} value={building} onChange={(key,value)=>setBuilding((prev)=>({...prev,[key]:value}))} />
          </View>

          {/* کد پستی */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Organization postal code *')}</Text>
            <TextInput
              value={organizationPostalCode}
              onChangeText={setOrganizationPostalCode}
              editable={isEditing}
              keyboardType="numeric"
              maxLength={10}
              style={[styles.input, !isEditing && styles.inputDisabled]}
            />
          </View>

          {/* دکمه ذخیره تغییرات */}
          {isEditing && (
            <TouchableOpacity
              onPress={handleUpdateProfile}
              disabled={loading}
              style={styles.saveButton}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>{t('Save Changes')}</Text>
              )}
            </TouchableOpacity>
          )}

          {/* بخش تغییر رمز عبور */}
          <View style={styles.passwordSection}>
            <Text style={styles.sectionTitle}>{t('Change Password')}</Text>

            {/* رمز عبور فعلی */}
            <View style={styles.fieldContainer}>
              <Text style={styles.label}>{t('Current password')}</Text>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry={!showCurrentPassword}
                  style={styles.passwordInput}
                />
                <TouchableOpacity
                  onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showCurrentPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={22}
                    color="#666"
                  />
                </TouchableOpacity>
              </View>
              {errors.currentPassword && (
                <Text style={styles.errorText}>{errors.currentPassword}</Text>
              )}
            </View>

            {/* رمز عبور جدید */}
            <View style={styles.fieldContainer}>
              <Text style={styles.label}>{t('New password')}</Text>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showNewPassword}
                  style={styles.passwordInput}
                />
                <TouchableOpacity
                  onPress={() => setShowNewPassword(!showNewPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showNewPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={22}
                    color="#666"
                  />
                </TouchableOpacity>
              </View>
              {errors.newPassword && (
                <Text style={styles.errorText}>{errors.newPassword}</Text>
              )}
            </View>

            {/* تکرار رمز عبور */}
            <View style={styles.fieldContainer}>
              <Text style={styles.label}>{t('Confirm new password')}</Text>
              <View style={styles.passwordInputContainer}>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  style={styles.passwordInput}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={22}
                    color="#666"
                  />
                </TouchableOpacity>
              </View>
              {errors.confirmPassword && (
                <Text style={styles.errorText}>{errors.confirmPassword}</Text>
              )}
            </View>

            {/* دکمه تغییر رمز */}
            <TouchableOpacity
              onPress={handleChangePassword}
              disabled={loading}
              style={styles.changePasswordButton}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>{t('Change Password')}</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* دکمه خروج */}
          <TouchableOpacity
            onPress={logoutWithConfirmation}
            disabled={isLoggingOut}
            style={styles.logoutButton}
          >
            <Ionicons name="log-out-outline" size={20} color="#fff" />
            <Text style={styles.logoutButtonText}>{t('Log out of account')}</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>

      {/* DatePicker Modal */}
      <DatePickerModal
        datePickerModal={datePickerModal}
        setDatePickerModal={setDatePickerModal}
        birthDate={birthDate}
        setBirthDate={setBirthDate}
      />

    </KeyboardAvoidingView>
  );
};

const createLocalStyles = (NewStyles, isRTL) => StyleSheet.create({
  headerContainer: {
    width: '90%',
    alignSelf: 'center',
    backgroundColor: '#1976d2',
    ...NewStyles.border10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 15,
    ...NewStyles.row,
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 3,
    flexWrap: 'wrap',
    gap: 10,
  },
  headerInfo: {
    flexGrow: 1,
    flexBasis: 160,
    minWidth: 0,
    maxWidth: '100%',
  },
  headerTitle: {
    flexShrink: 1,
    color: '#fff',
    fontSize: 16,
    fontFamily: 'VazirBold',
  },
  editButton: {
    maxWidth: '100%',
    flexShrink: 1,
    ...NewStyles.row,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  editButtonText: {
    flexShrink: 1,
    color: '#fff',
    fontSize: 14,
    fontFamily: 'VazirLight',
    marginRight: 6,
  },
  formContainer: {
    width: '90%',
    alignSelf: 'center',
    marginBottom: 12,
  },
  imageContainer: {
    marginBottom: 20,
    alignItems: 'center',
    paddingVertical: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 8,
  },
  placeholderImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  imageText: {
    fontSize: 14,
    fontFamily: 'VazirLight',
    color: '#666',
  },
  fieldContainer: {
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontFamily: 'VazirLight',
    color: '#333',
    marginBottom: 6,
    ...NewStyles.text10,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#ccc',
    fontSize: 14,
    fontFamily: 'VazirLight',
    ...NewStyles.text10,
    minHeight: 40,
  },
  inputDisabled: {
    backgroundColor: '#e8e8e8',
    color: '#666',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  dateText: {
    fontSize: 14,
    fontFamily: 'VazirLight',
    color: '#333',
  },
  placeholderText: {
    color: '#999',
  },
  rowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  halfField: {
    flex: 1,
  },
  saveButton: {
    backgroundColor: '#1976d2',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 10,
    marginBottom: 20,
    alignItems: 'center',
    elevation: 3,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'VazirBold',
  },
  passwordSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 2,
    borderTopColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'VazirBold',
    color: '#1976d2',
    marginBottom: 15,
    textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr',
  },
  passwordInputContainer: {
    position: 'relative',
  },
  passwordInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    paddingLeft: 45,
    borderWidth: 1,
    borderColor: '#ccc',
    fontSize: 14,
    fontFamily: 'VazirLight',
    textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr',
    minHeight: 40,
  },
  eyeIcon: {
    position: 'absolute',
    left: 12,
    top: 9,
  },
  errorText: {
    color: '#ff0000',
    fontSize: 12,
    fontFamily: 'VazirLight',
    marginTop: 4,
    ...NewStyles.text,
  },
  changePasswordButton: {
    backgroundColor: '#ff9800',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 15,
    marginBottom: 15,
    alignItems: 'center',
    elevation: 3,
  },
  logoutButton: {
    backgroundColor: '#f44336',
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 10,
    marginBottom: 20,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    elevation: 3,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'VazirBold',
    marginRight: 8,
  },
  prefixInput: {
    width: 70,
    backgroundColor: '#ddd',
    textAlign: 'center',
    borderRadius: 10,
    paddingVertical: 10,
  },
});

export default OrganizationProfile;

