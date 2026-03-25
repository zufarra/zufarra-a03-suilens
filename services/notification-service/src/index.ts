import { Elysia, t } from "elysia";
import { swagger } from "@elysiajs/swagger";
import { startConsumer, type RealtimeNotification } from "./consumer";

const healthSchema = t.Object({
  status: t.String(),
  service: t.String(),
});

const app = new Elysia()
  .use(
    swagger({
      path: "/docs",
      documentation: {
        info: {
          title: "Notification Service API",
          version: "1.0.0",
          description: "API notification service suilens",
        },
        tags: [
          {
            name: "Health",
            description: "Endpoint health check service",
          },
          {
            name: "Realtime",
            description: "WebSocket realtime notification stream",
          },
        ],
      },
    }),
  )
  .ws("/ws/notifications", {
    open(ws) {
      ws.subscribe("notifications");
    },
    close(ws) {
      ws.unsubscribe("notifications");
    },
  })
  .get("/health", () => ({ status: "ok", service: "notification-service" }), {
    detail: {
      tags: ["Health"],
      summary: "Cek status service",
    },
    response: {
      200: healthSchema,
    },
  })
  .listen(3003);

startConsumer((notification: RealtimeNotification) => {
  app.server?.publish("notifications", JSON.stringify(notification));
}).catch(console.error);

console.log(`Notification Service running on port ${app.server?.port}`);
