import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { db } from "./db";
import { orders } from "./db/schema";
import { eq } from "drizzle-orm";
import { publishEvent } from "./events";

const CATALOG_SERVICE_URL =
  process.env.CATALOG_SERVICE_URL || "http://localhost:3001";

interface CatalogLens {
  id: string;
  modelName: string;
  manufacturerName: string;
  dayPrice: string;
}

interface LensSnapshot {
  modelName: string;
  manufacturerName: string;
  dayPrice: string;
}

type OrderRow = typeof orders.$inferSelect;

const orderRequestSchema = t.Object({
  customerName: t.String(),
  customerEmail: t.String({ format: "email" }),
  lensId: t.String({ format: "uuid" }),
  startDate: t.String({ format: "date" }),
  endDate: t.String({ format: "date" }),
});

const orderSchema = t.Object({
  id: t.String({ format: "uuid" }),
  customerName: t.String(),
  customerEmail: t.String({ format: "email" }),
  lensId: t.String({ format: "uuid" }),
  lensSnapshot: t.Object({
    modelName: t.String(),
    manufacturerName: t.String(),
    dayPrice: t.String(),
  }),
  startDate: t.String({ format: "date-time" }),
  endDate: t.String({ format: "date-time" }),
  totalPrice: t.String(),
  status: t.Union([
    t.Literal("pending"),
    t.Literal("confirmed"),
    t.Literal("active"),
    t.Literal("returned"),
    t.Literal("cancelled"),
  ]),
  createdAt: t.String({ format: "date-time" }),
});

const errorSchema = t.Object({
  error: t.String(),
});

const healthSchema = t.Object({
  status: t.String(),
  service: t.String(),
});

const serializeOrder = (order: OrderRow) => {
  const lensSnapshot = order.lensSnapshot as LensSnapshot;

  return {
    ...order,
    lensSnapshot,
    startDate: new Date(order.startDate).toISOString(),
    endDate: new Date(order.endDate).toISOString(),
    createdAt: new Date(order.createdAt).toISOString(),
  };
};

const app = new Elysia()
  .use(cors())
  .use(
    swagger({
      path: "/docs",
      documentation: {
        info: {
          title: "Order Service API",
          version: "1.0.0",
          description: "API untuk pembuatan dan pengambilan data order suilens",
        },
        tags: [
          {
            name: "Orders",
            description: "Endpoint manajemen order",
          },
          {
            name: "Health",
            description: "Endpoint health check service",
          },
        ],
      },
    }),
  )
  .post(
    "/api/orders",
    async ({ body, status }) => {
      const lensResponse = await fetch(
        `${CATALOG_SERVICE_URL}/api/lenses/${body.lensId}`,
      );
      if (!lensResponse.ok) {
        return status(404, { error: "Lens not found" });
      }
      const lens = (await lensResponse.json()) as CatalogLens;

      const start = new Date(body.startDate);
      const end = new Date(body.endDate);
      const days = Math.ceil(
        (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
      );
      if (days <= 0) {
        return status(400, { error: "End date must be after start date" });
      }
      const totalPrice = (days * parseFloat(lens.dayPrice)).toFixed(2);

      const [order] = await db
        .insert(orders)
        .values({
          customerName: body.customerName,
          customerEmail: body.customerEmail,
          lensId: body.lensId,
          lensSnapshot: {
            modelName: lens.modelName,
            manufacturerName: lens.manufacturerName,
            dayPrice: lens.dayPrice,
          },
          startDate: start,
          endDate: end,
          totalPrice,
        })
        .returning();
      if (!order) {
        return status(500, { error: "Failed to create order" });
      }

      await publishEvent("order.placed", {
        orderId: order.id,
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        lensName: lens.modelName,
      });

      return status(201, serializeOrder(order));
    },
    {
      detail: {
        tags: ["Orders"],
        summary: "Buat order penyewaan lensa",
      },
      body: orderRequestSchema,
      response: {
        201: orderSchema,
        400: errorSchema,
        404: errorSchema,
        500: errorSchema,
      },
    },
  )
  .get(
    "/api/orders",
    async () => {
      const rows = await db.select().from(orders);
      return rows.map(serializeOrder);
    },
    {
      detail: {
        tags: ["Orders"],
        summary: "Ambil seluruh data order",
      },
      response: {
        200: t.Array(orderSchema),
      },
    },
  )
  .get(
    "/api/orders/:id",
    async ({ params, status }) => {
      const results = await db
        .select()
        .from(orders)
        .where(eq(orders.id, params.id));
      if (!results[0]) {
        return status(404, { error: "Order not found" });
      }
      return serializeOrder(results[0]);
    },
    {
      detail: {
        tags: ["Orders"],
        summary: "Ambil detail order berdasarkan ID",
      },
      params: t.Object({
        id: t.String({ format: "uuid" }),
      }),
      response: {
        200: orderSchema,
        404: errorSchema,
      },
    },
  )
  .get("/health", () => ({ status: "ok", service: "order-service" }), {
    detail: {
      tags: ["Health"],
      summary: "Cek status service",
    },
    response: {
      200: healthSchema,
    },
  })
  .listen(3002);

console.log(`Order Service running on port ${app.server?.port}`);
