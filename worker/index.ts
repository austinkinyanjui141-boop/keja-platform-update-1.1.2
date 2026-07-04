import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { accountRoutes } from "./routes/account";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { imageRoutes, propertyRoutes } from "./routes/properties";
import { verificationRoutes } from "./routes/verification";
import { subscriptionRoutes } from "./routes/subscriptions";
import { seoRoutes } from "./routes/seo";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>();

app.use("*", secureHeaders());
app.onError((error, c) => {
  console.error(error);
  return c.json({ error: { message: "Something went wrong", status: 500 } }, 500);
});
app.notFound(c => c.json({ error: { message: "Route not found", status: 404 } }, 404));

app.route("/api/auth", authRoutes);
app.route("/api/properties", propertyRoutes);
app.route("/api/images", imageRoutes);
app.route("/api/verification", verificationRoutes);
app.route("/api/subscription", subscriptionRoutes);
app.get("/api/health", c => c.json({ ok: true, service: "keja-api" }));
app.route("/api/admin", adminRoutes);
app.route("/api", accountRoutes);
app.route("/", seoRoutes);

export default app;
