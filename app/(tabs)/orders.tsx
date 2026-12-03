
import React, { useEffect, useMemo, useState } from "react";

import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from "react-native";

import { getOrders } from "../../src/services/orderService";
import { router } from "expo-router";

export default function Orders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [showCalendar, setShowCalendar] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, []);

  // Load orders - Newest first
  const loadOrders = async () => {
    try {
      setLoading(true);

      const data = await getOrders();

      const sortedOrders = [...data].sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();

        return (
          (Number.isFinite(dateB) ? dateB : 0) -
          (Number.isFinite(dateA) ? dateA : 0)
        );
      });

      setOrders(sortedOrders);
    } catch (error) {
      console.log("Load Orders Error:", error);
    } finally {
      setLoading(false);
    }
  };

  // Format date and time
  const formatDateTime = (dateValue: string) => {
    if (!dateValue) return "Date unavailable";

    const date = new Date(dateValue);

    if (isNaN(date.getTime())) return "Date unavailable";

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Compare dates
  const isSameDate = (date1: Date, date2: Date) => {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  };

  // Calendar dates
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days: (Date | null)[] = [];

    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    for (let day = 1; day <= totalDays; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  }, [calendarMonth]);

  // Change month
  const changeMonth = (amount: number) => {
    setCalendarMonth(
      new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() + amount,
        1
      )
    );
  };

  // Select date
  const selectDate = (date: Date) => {
    setSelectedDate(date);
    setShowCalendar(false);
  };

  // Filter orders
  const filteredOrders = selectedDate
    ? orders.filter((item) => {
        if (!item.createdAt) return false;

        const orderDate = new Date(item.createdAt);

        return (
          !isNaN(orderDate.getTime()) &&
          isSameDate(orderDate, selectedDate)
        );
      })
    : orders;

  return (
    <View style={styles.container}>

      {/* HEADER */}
      <Text style={styles.title}>My Orders 📦</Text>

      {/* DATE FILTER BUTTON */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => {
            setCalendarMonth(selectedDate || new Date());
            setShowCalendar(true);
          }}
        >
          <Text style={styles.dateButtonText}>
            📅 {selectedDate
              ? selectedDate.toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "Select Date"}
        </Text>
        </TouchableOpacity>

        {selectedDate && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setSelectedDate(null)}
          >
            <Text style={styles.clearText}>Clear ✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ORDER COUNT */}
      <Text style={styles.resultText}>
        {selectedDate
          ? `${filteredOrders.length} orders found`
          : `${orders.length} total orders`}
      </Text>

      {/* ORDERS LIST */}
      {loading ? (
        <Text style={styles.message}>Loading orders...</Text>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          onRefresh={loadOrders}
          refreshing={loading}
          ListEmptyComponent={
            <Text style={styles.message}>
              {selectedDate
                ? "No orders found for this date."
                : "You haven't placed any orders yet."}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.orderId}>
                Order ID: {item.id}
              </Text>

              <Text style={styles.dateText}>
                📅 {formatDateTime(item.createdAt)}
              </Text>

              <Text style={styles.total}>
                ₹{item.total}
              </Text>

              <Text
                style={[
                  styles.status,
                  item.status?.toLowerCase() === "cancelled" &&
                    styles.cancelledStatus,
                ]}
              >
                {item.status || "Pending"}
              </Text>

              <TouchableOpacity
                style={styles.trackButton}
                onPress={() =>
                  router.push(`/tracking/${item.id}`)
                }
              >
                <Text style={styles.trackButtonText}>
                  Track Order
                </Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      {/* CUSTOM CALENDAR */}
      <Modal
        visible={showCalendar}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCalendar(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.calendarContainer}>

            {/* CALENDAR HEADER */}
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                style={styles.monthArrow}
                onPress={() => changeMonth(-1)}
              >
                <Text style={styles.arrowText}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.monthTitle}>
                {calendarMonth.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </Text>

              <TouchableOpacity
                style={styles.monthArrow}
                onPress={() => changeMonth(1)}
              >
                <Text style={styles.arrowText}>›</Text>
              </TouchableOpacity>
            </View>

            {/* WEEK DAYS */}
            <View style={styles.weekRow}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                (day) => (
                  <Text key={day} style={styles.weekDay}>
                    {day}
                  </Text>
                )
              )}
            </View>

            {/* CALENDAR DATES */}
            <View style={styles.daysGrid}>
              {calendarDays.map((date, index) => {
                if (!date) {
                  return (
                    <View
                      key={`empty-${index}`}
                      style={styles.dayCell}
                    />
                  );
                }

                const isSelected =
                  selectedDate && isSameDate(date, selectedDate);

                const isToday = isSameDate(date, new Date());

                return (
                  <TouchableOpacity
                    key={date.toISOString()}
                    style={[
                      styles.dayCell,
                      isSelected && styles.selectedDay,
                      !isSelected && isToday && styles.todayDay,
                    ]}
                    onPress={() => selectDate(date)}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isSelected && styles.selectedDayText,
                        !isSelected && isToday && styles.todayText,
                      ]}
                    >
                      {date.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* CALENDAR FOOTER */}
            <View style={styles.calendarFooter}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedDate(null);
                  setShowCalendar(false);
                }}
              >
                <Text style={styles.footerClear}>Clear Filter</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setShowCalendar(false)}
              >
                <Text style={styles.footerCancel}>Cancel</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 15,
    backgroundColor: "#FFFFFF",
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#111827",
  },

  filterContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 15,
  },

  dateButton: {
    backgroundColor: "#111827",
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 10,
  },

  dateButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },

  clearButton: {
    backgroundColor: "#FEE2E2",
    padding: 12,
    borderRadius: 10,
  },

  clearText: {
    color: "#EF4444",
    fontWeight: "bold",
  },

  resultText: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 12,
    fontWeight: "600",
  },

  listContent: {
    paddingBottom: 100,
    flexGrow: 1,
  },

  card: {
    backgroundColor: "#F3F4F6",
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
  },

  orderId: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
  },

  dateText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
  },

  total: {
    fontSize: 20,
    marginTop: 10,
    fontWeight: "bold",
    color: "#111827",
  },

  status: {
    marginTop: 10,
    color: "#16A34A",
    fontWeight: "bold",
  },

  cancelledStatus: {
    color: "#EF4444",
  },

  trackButton: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderRadius: 10,
    marginTop: 14,
    paddingVertical: 12,
  },

  trackButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  message: {
    textAlign: "center",
    marginTop: 40,
    fontSize: 16,
    color: "#6B7280",
  },

  // CALENDAR STYLES
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  calendarContainer: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
  },

  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },

  monthTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
  },

  monthArrow: {
    width: 38,
    height: 38,
    backgroundColor: "#F3F4F6",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  arrowText: {
    fontSize: 28,
    color: "#111827",
    lineHeight: 32,
  },

  weekRow: {
    flexDirection: "row",
    marginBottom: 10,
  },

  weekDay: {
    width: "14.2857%",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "bold",
    color: "#6B7280",
  },

  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  dayCell: {
    width: "14.2857%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 30,
    marginBottom: 4,
  },

  dayText: {
    fontSize: 14,
    color: "#111827",
  },

  selectedDay: {
    backgroundColor: "#111827",
  },

  selectedDayText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },

  todayDay: {
    borderWidth: 1,
    borderColor: "#111827",
  },

  todayText: {
    fontWeight: "bold",
  },

  calendarFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginTop: 15,
    paddingTop: 15,
  },

  footerClear: {
    color: "#EF4444",
    fontWeight: "bold",
  },

  footerCancel: {
    color: "#111827",
    fontWeight: "bold",
  },
});
