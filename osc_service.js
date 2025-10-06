require("dotenv").config();
const express = require("express");
const app = express();
const bodyParser = require("body-parser");
const MAIN_ROUTE = require("./src/router/main.router");
const dayjs = require("dayjs");
const cors = require("cors");

// Increase payload size limits for JSON and URL-encoded data
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// For handling multipart/form-data (file uploads)
const multer = require("multer");
const upload = multer({
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));

// JWT Error Handler
app.use((err, req, res, next) => {
  if (err.name === "UnauthorizedError") {
    return res.status(401).json({ message: "Invalid token" });
  }
  next(err);
});

// Routes
app.use("/", MAIN_ROUTE);

// General Error Handler
app.use((err, req, res, next) => {
  console.log(`${dayjs().format("YYYY-MM-DD HH:mm:ss")} : ${err}`);
  res.status(500).send("Internal Server Error");
});

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});
