<template>
  <v-container class="py-8" max-width="800">
    <v-card>
      <v-card-title class="d-flex align-center justify-space-between">
        <span>Live Order Notifications</span>
        <v-chip size="small" :color="connectionColor" variant="flat">
          {{ connectionLabel }}
        </v-chip>
      </v-card-title>
      <v-divider></v-divider>

      <v-card-text class="py-6" style="min-height: 500px">
        <div
          v-if="notifications.length === 0"
          class="text-center text-grey py-8"
        >
          <p class="text-sm">No notifications yet</p>
        </div>

        <div v-else>
          <div
            v-for="(notification, index) in notifications"
            :key="index"
            class="mb-4 pb-4"
            :style="
              index < notifications.length - 1
                ? 'border-bottom: 1px solid #eee;'
                : ''
            "
          >
            <p class="text-sm ma-0">
              Order placed for {{ notification.data.lensName }} by
              {{ notification.data.customerName }}
            </p>
            <p class="text-xs text-grey-darken-1 mt-1">
              {{ notification.message }}
            </p>
            <p class="text-xs text-grey-darken-1 mt-1">
              {{ formatTime(notification.timestamp) }}
            </p>
          </div>
        </div>
      </v-card-text>

      <v-divider v-if="notifications.length > 0"></v-divider>
      <v-card-actions v-if="notifications.length > 0">
        <v-spacer></v-spacer>
        <v-btn size="small" variant="text" @click="clearNotifications">
          Clear
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-container>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const WS_URL =
  import.meta.env.VITE_NOTIFICATION_WS || "ws://localhost:3003/ws/notifications";

const notifications = ref([]);
const connectionState = ref("connecting");
let socket = null;
let reconnectTimer = null;
let shouldReconnect = true;

const connectionLabel = computed(() => {
  if (connectionState.value === "connected") return "Connected";
  if (connectionState.value === "connecting") return "Connecting";
  if (connectionState.value === "reconnecting") return "Reconnecting";
  return "Disconnected";
});

const connectionColor = computed(() => {
  if (connectionState.value === "connected") return "success";
  if (connectionState.value === "connecting") return "warning";
  if (connectionState.value === "reconnecting") return "warning";
  return "error";
});

function formatTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function clearNotifications() {
  notifications.value = [];
}

function connectWebSocket() {
  if (socket) {
    socket.close();
  }

  connectionState.value = notifications.value.length === 0 ? "connecting" : "reconnecting";
  socket = new WebSocket(WS_URL);

  socket.onopen = () => {
    connectionState.value = "connected";
  };

  socket.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.event !== "order.placed") return;
      notifications.value.unshift(payload);
    } catch (error) {
      console.error("Failed to parse websocket payload", error);
    }
  };

  socket.onclose = () => {
    connectionState.value = "disconnected";
    if (shouldReconnect) {
      reconnectTimer = window.setTimeout(connectWebSocket, 2000);
    }
  };

  socket.onerror = () => {
    socket?.close();
  };
}

onMounted(() => {
  connectWebSocket();
});

onBeforeUnmount(() => {
  shouldReconnect = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }
  socket?.close();
});
</script>
