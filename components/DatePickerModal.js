import { View, Modal, StyleSheet, TouchableWithoutFeedback, Text, TouchableOpacity } from 'react-native';
import React, { useMemo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DatePicker, { getFormatedDate } from 'react-native-modern-datepicker';

import NewStyles from '@styles/NewStyles';
import { themeColor1, themeColor10, themeColor4, themeColor6 } from '@theme/Color';
import Button from './Button';
import { Ionicons } from '@expo/vector-icons';

// Pre-calculate colors outside component to prevent re-renders
const WRAPPER_BG_COLOR = themeColor10.bgColor(0.4);
const MODAL_BG_COLOR = themeColor4.bgColor(1);
const BUTTON_BG_COLOR = themeColor1.bgColor(1);
const BUTTON_TEXT_COLOR = themeColor4.bgColor(1);
const MAIN_COLOR = themeColor1.bgColor(1);

// Pre-calculate DatePicker options outside component to prevent re-renders
const DATE_PICKER_OPTIONS = {
    defaultFont: 'VazirLight',
    headerFont: 'VazirLight',
    mainColor: MAIN_COLOR
};

const DatePickerModal = React.memo(function DatePickerModal({
    datePickerModal,
    setDatePickerModal,
    birthDate,
    setBirthDate,
    isCurrentDate,
    minimumDate = null, // تاریخ حداقل (اختیاری)
    maximumDate = null,  // تاریخ حداکثر (اختیاری),
    onDateChange
}) {
    const { t, i18n } = useTranslation();
    const isGregorian = i18n.language !== 'fa';

    const date = useMemo(() => new Date(), []);

    // محاسبه تاریخ جاری به صورت شمسی
    const currentDate = useMemo(() =>
        getFormatedDate(new Date(date.getTime()), isGregorian ? 'YYYY/MM/DD' : 'jYYYY/jMM/jDD'),
        [date, isGregorian]);

    // اگر maximumDate پاس نشده، از تاریخ امروز استفاده کن
    const maxDate = useMemo(() => {
        return maximumDate || currentDate;
    }, [maximumDate, currentDate]);

    // اگر minimumDate پاس نشده، از undefined استفاده کن (بدون محدودیت)
    const minDate = useMemo(() => {
        return minimumDate || undefined;
    }, [minimumDate]);

    const [selectingMonth, setSelectingMonth] = useState(false);
    const [visibleMonth, setVisibleMonth] = useState(null);

    useEffect(() => {
        if (!datePickerModal) {
            setSelectingMonth(false);
            setVisibleMonth(null);
        }
    }, [datePickerModal, isGregorian]);

    const selectMonth = useCallback((monthYear) => {
        const [year, month] = monthYear.split(' ');
        if (!year || !month) return;
        setVisibleMonth(`${year}/${month}/01`);
        setSelectingMonth(false);
    }, []);

    // Memoized callbacks to prevent infinite re-renders
    const handleRequestClose = useCallback(() => {
        setDatePickerModal(prev => !prev);
    }, [setDatePickerModal]);

    // Empty callbacks required by react-native-modern-datepicker
    // Using empty dependency array to prevent re-renders
    const handleDateChange = useCallback(() => {
        // Intentionally empty - required by library
    }, []);

    const handleMonthYearChange = useCallback(() => {
        // Intentionally empty - required by library
    }, []);

    const handleSelectedChange = useCallback((selectedDate) => {
        console.log('📅 DatePickerModal - تاریخ انتخاب شده:', selectedDate);
        console.log('📅 DatePickerModal - بعد از slice:', selectedDate.slice(0, 10));
        if (onDateChange) {
            onDateChange(selectedDate)
        }
        setBirthDate(selectedDate.slice(0, 10));
    }, [setBirthDate]);

    const handleConfirm = useCallback(() => {
        setDatePickerModal(false);

    }, [setDatePickerModal]);

    return (
        <Modal animationType='fade' transparent={true} visible={datePickerModal} onRequestClose={handleRequestClose}>
            {/* <TouchableWithoutFeedback onPress={() => { setDatePickerModal(false) }}> */}
            <View style={[styles.wrapper, NewStyles.center]}>
                <TouchableWithoutFeedback onPress={() => { }}>
                    <View style={styles.modalView}>
                        <TouchableOpacity style={[{ height: 40, width: 40, backgroundColor: themeColor6.bgColor(0.2), marginBottom: 20, alignSelf:'flex-end' }, NewStyles.border10, NewStyles.center]} onPress={()=>{setDatePickerModal(false);}}>
                            <Ionicons
                                name={'close'}
                                size={20}
                                color={themeColor6.bgColor(1)}
                            />
                        </TouchableOpacity>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => setSelectingMonth((value) => !value)}
                            style={styles.monthToggle}
                        >
                            <Text style={styles.monthToggleText}>
                                {selectingMonth ? t('Select Date') : t('انتخاب سال و ماه')}
                            </Text>
                        </TouchableOpacity>
                        <View style={styles.calendarContainer}>
                            <DatePicker
                                key={`${isGregorian}-${selectingMonth}-${visibleMonth || ''}`}
                                mode={selectingMonth ? 'monthYear' : 'calendar'}
                                isGregorian={isGregorian}
                                options={DATE_PICKER_OPTIONS}
                                style={styles.calendar}
                                selected={birthDate}
                                current={visibleMonth || isCurrentDate || currentDate}
                                minimumDate={minDate}
                                maximumDate={maxDate}
                                onDateChange={handleDateChange}
                                onMonthYearChange={selectingMonth ? selectMonth : handleMonthYearChange}
                                onSelectedChange={handleSelectedChange}
                            />
                        </View>

                        {/* دکمه بستن */}

                        <Button title={t('Confirm')} onPress={handleConfirm} />
                    </View>
                </TouchableWithoutFeedback>
            </View>
            {/* </TouchableWithoutFeedback> */}
        </Modal>
    )
});

// Custom comparison function for React.memo
// Only re-render if these specific props change
function arePropsEqual(prevProps, nextProps) {
    return (
        prevProps.datePickerModal === nextProps.datePickerModal &&
        prevProps.birthDate === nextProps.birthDate &&
        prevProps.isCurrentDate === nextProps.isCurrentDate &&
        prevProps.minimumDate === nextProps.minimumDate &&
        prevProps.maximumDate === nextProps.maximumDate
        // Intentionally exclude setDatePickerModal and setBirthDate from comparison
        // as they cause unnecessary re-renders when parent re-renders
    );
}

export default React.memo(DatePickerModal, arePropsEqual);

const styles = StyleSheet.create({
    wrapper: {
        flex: 1,
        backgroundColor: WRAPPER_BG_COLOR,
    },
    modalView: {
        width: '90%',
        backgroundColor: MODAL_BG_COLOR,
        borderRadius: 10,
        padding: 15,
        alignItems: 'center',
        maxWidth: 400
    },
    monthToggle: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 6 },
    monthToggleText: { color: MAIN_COLOR, fontFamily: 'VazirBold' },
    calendarContainer: {
        width: '100%',
        aspectRatio: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
    },
    calendar: {
        width: '100%',
        height: '100%',
        borderRadius: 10,
    },
    closeButton: {
        width: '100%',
        backgroundColor: BUTTON_BG_COLOR,
        paddingVertical: 12,
        paddingHorizontal: 40,
        borderRadius: 8,
        alignItems: 'center',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    closeButtonText: {
        color: BUTTON_TEXT_COLOR,
        fontSize: 16,
        fontWeight: 'bold',
    }
});
