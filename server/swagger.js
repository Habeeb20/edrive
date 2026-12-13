// import swaggerJsdoc from "swagger-jsdoc";
// export default swaggerJsdoc({
//   definition: { openapi: "3.0.0", info: { title: "eDrive API", version: "1.0.0", description: "Ride-hailing API: auth, OTP, onboarding, referrals, liveness." },
//     servers: [{ url: "/api" }], components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } } },
//   apis: ["./routes/*.js"],
// });



// server/swagger.js
import swaggerJsdoc from "swagger-jsdoc";
import { ridePaths, socketDocs } from "./docs/rideDocs.js";
export default swaggerJsdoc({
  definition: { openapi: "3.0.0", info: { title: "eDrive API", version: "2.0.0", description: "Auth, onboarding, referrals, liveness, ride booking and real-time." + socketDocs },
    servers: [{ url: "/api" }], components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } }, paths: ridePaths },
  apis: ["./routes/*.js"],
});