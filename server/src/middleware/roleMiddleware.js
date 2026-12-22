
/**
 * Check whether the logged-in user has the required role.
 * This middleware must run after authenticateToken.
 */
function authorizeRole(...allowedRoles) {
  return (req, res, next) => {

    // Check whether the user is authenticated
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required. Please log in."
      });
    }

    // Check whether the user's role is allowed
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Access forbidden. You do not have permission."
      });
    }

    // User has the required role
    next();
  };
}

module.exports = {
  authorizeRole
};
