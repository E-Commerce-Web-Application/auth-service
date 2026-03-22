const PORT = process.env.PORT;

const swaggerSpecs = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Auth Service API Documentation",
      description:
        "API Documentation for managing the auth functionalities within the platform",
      version: "1.0.0",
      contact: {
        name: "Anuka Samuditha",
        email: "anukasamuditha@gmail.com",
      },
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
      },
    ],
    tags: [
      {
        name: "Auth Service",
        description:
          "Authentication management endpoints for registering, login, authenticating users.",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },

  apis: ["./app/routes/*.ts"],
};

export default swaggerSpecs;
