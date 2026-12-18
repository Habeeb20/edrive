// server/server.js (replace)
import http from "http";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import "./config/index.js";
import connectDB from "./config/db.js";
import spec from "./swagger.js";
import auth from "./routes/auth.js";
import users from "./routes/user.js";
import geo from "./routes/geo.js";
import rides from "./routes/rides.js";
import drivers from "./routes/drivers.js";
import notifications from "./routes/notifications.js";
import { initSocket } from "./socket/index.js";
import commission from "./routes/commission.routes.js";
import trips from "./routes/trips.routes.js";
import trucks from "./routes/trucks.routes.js"
import rentals from "./routes/rentals.routes.js"
import overview from "./routes/overview.routes.js";
import schedules from "./routes/schedules.routes.js";
import students from "./routes/student.routes.js"
const app = express();
const server = http.createServer(app);

// Allowed browser origins (comma-separated in CLIENT_URL), used for both REST and sockets
const origins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""));

app.use(morgan("dev"), cors({ origin: origins }), express.json());

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(spec));
app.use("/api/auth", auth);
app.use("/api/users", users);
app.use("/api/geo", geo);
app.use("/api/rides", rides);
app.use("/api/drivers", drivers);
app.use("/api/notifications", notifications);
app.use("/api/commission", commission);
app.use("/api/trips", trips);
app.use("/api/trucks", trucks)
app.use("/api/rentals", rentals)
app.use("/api/student", students)
app.use("/api/schedules", schedules);
app.use("/api/overview", overview);
initSocket(server, origins);

await connectDB();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`eDrive API + sockets on :${PORT}  docs: /api/docs`));