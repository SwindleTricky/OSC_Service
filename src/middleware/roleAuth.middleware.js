const ROLES = require("../config/roles.config");

const checkRole = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      console.log("Checking role access:", {
        userRole: req.user?.role,
        allowedRoles: allowedRoles,
        user: req.user,
      });

      if (!req.user) {
        return res.status(401).json({
          status: 0,
          message: "Authentication required",
        });
      }
      // Always allow admin
      if (Number(req.user.role) === ROLES.ADMIN) {
        return next();
      }
      const hasRole = allowedRoles.includes(Number(req.user.role));
      console.log("Has role:", hasRole);

      if (!hasRole) {
        // Convert role IDs to role names
        const allowedRoleNames = allowedRoles.map(
          (roleId) =>
            Object.keys(ROLES).find((key) => ROLES[key] === roleId) || "Unknown"
        );

        const userRoleName =
          Object.keys(ROLES).find(
            (key) => ROLES[key] === Number(req.user.role)
          ) || "Unknown";

        return res.status(403).json({
          status: 0,
          message: `Access forbidden - Required roles: ${allowedRoleNames.join(
            ", "
          )}, Your role: ${userRoleName}`,
        });
      }

      next();
    } catch (error) {
      console.error("Role verification error:", error);
      return res.status(500).json({
        status: 0,
        message: "Role verification failed",
      });
    }
  };
};

module.exports = checkRole;
