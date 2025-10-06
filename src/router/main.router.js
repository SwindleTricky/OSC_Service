const express = require("express");
const router = express.Router();
const MAIN_CONT = require("../controller/main.controller");
const AUTH_CONT = require("../controller/auth.controller");
const authMiddleware = require("../middleware/auth.middleware");
const checkRole = require("../middleware/roleAuth.middleware");
const ROLES = require("../config/roles.config");
const multer = require("multer");

//Authentication middleware
router.post("/verify-token", authMiddleware, (req, res) => {
  res.status(200).send({ status: 1, message: "Token is valid" });
});

// Public routes
router.post("/log_in", AUTH_CONT.LOG_IN);
router.post("/register", AUTH_CONT.REGISTER);
router.post("/get_export_data", MAIN_CONT.GET_EXPORT_DATA);

// Protected routes with role-based access
// View files - All roles can access
router.post(
  "/view_file",
  authMiddleware,
  checkRole(ROLES.ASSESSOR, ROLES.PURCHASE, ROLES.CLERK, ROLES.GUEST),
  MAIN_CONT.VIEW_FILE
);

// QO operations - All except guests

// Supplier operations - Admin, Assessor, Purchase only
router.post(
  "/get_supplier",
  authMiddleware,
  checkRole(ROLES.ASSESSOR, ROLES.PURCHASE),
  MAIN_CONT.GET_SUPPLIER
);
router.post(
  "/submit_gqs",
  authMiddleware,
  checkRole(ROLES.ASSESSOR, ROLES.PURCHASE),
  MAIN_CONT.SUBMIT_GQS
);
router.post(
  "/get_gqs_data",
  authMiddleware,
  checkRole(ROLES.ASSESSOR, ROLES.PURCHASE),
  MAIN_CONT.GET_GQS_DATA
);
router.post(
  "/add_price",
  authMiddleware,
  checkRole(ROLES.ASSESSOR, ROLES.PURCHASE),
  MAIN_CONT.ADD_PRICE
);
router.post(
  "/get_qo",
  authMiddleware,
  checkRole(ROLES.PURCHASE),
  MAIN_CONT.GET_QO
);
router.post(
  "/req_quo",
  // authMiddleware,
  // checkRole(ROLES.PURCHASE),
  MAIN_CONT.REQ_QUO
);

// Asessor operations
router.post(
  "/get_price_compare",
  authMiddleware,
  MAIN_CONT.GET_PRICE_COMPARE,
  checkRole(ROLES.ASSESSOR)
);

router.post(
  "/register_price",
  authMiddleware,
  checkRole(ROLES.ASSESSOR),
  MAIN_CONT.REGISTER_PRICE
);
// CLERK operations
router.post(
  "/get_backlog",
  authMiddleware,
  checkRole(ROLES.CLERK),
  MAIN_CONT.GET_BACKLOG
);

router.post(
  "/get_backlog_outside",
  authMiddleware,
  checkRole(ROLES.CLERK),
  MAIN_CONT.GET_BACKLOG_OUTSIDE
);

// Admin only operations

const upload = multer({
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});

// Update the route to handle multiple files
router.post("/request", upload.array("drawingFiles"), MAIN_CONT.REQUEST);

module.exports = router;
