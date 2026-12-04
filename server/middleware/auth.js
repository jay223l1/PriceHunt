const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "pricehunt_super_secret_jwt_key_2026";

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access denied. Authentication token is missing.",
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({
      success: false,
      message: "Invalid or expired session token. Please sign in again.",
    });
  }
}

module.exports = authenticateToken;

